import {
  PEER_REVIEW_DAILY_LIMIT,
  type PeerNote,
  type PeerReviewView,
  type PersonRef,
  type Role,
} from '@hub/shared';
import { DomainError } from '../../common/errors';

/**
 * Pure rules of peer review (learning-hub#142), tested in peer-review-rules.spec.ts.
 * A member who completed a project may advise another member on the same exercise while
 * that submission waits for a mentor. The advice never changes the submission, and the
 * author does not learn who wrote it; mentors and admins do.
 */

export interface Viewer {
  id: string;
  roles: Role[];
}

/** Vietnam has no daylight saving time, so a fixed offset is exact. */
const VN_OFFSET_MS = 7 * 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

/** Mentors and admins see who wrote each peer review. */
export function isStaff(viewer: Viewer): boolean {
  return viewer.roles.includes('mentor') || viewer.roles.includes('admin');
}

/** 00:00 Vietnam time of the day `now` falls in: the daily limit resets then. */
export function vnDayStart(now: Date): Date {
  const local = now.getTime() + VN_OFFSET_MS;
  return new Date(local - (local % DAY_MS) - VN_OFFSET_MS);
}

/**
 * Why the viewer cannot give peer reviews on this exercise at all, or null. Used both
 * for the "Góp ý cho bạn khác" panel and before saving one.
 */
export function giveBlocker(input: {
  exerciseType: string;
  hasApproved: boolean;
  doneToday: number;
}): string | null {
  if (input.exerciseType !== 'project') return 'Chỉ bài project mới có góp ý chéo.';
  if (!input.hasApproved) return 'Hoàn thành bài này trước, rồi bạn góp ý cho bạn khác được.';
  if (input.doneToday >= PEER_REVIEW_DAILY_LIMIT) {
    return `Hôm nay bạn đã góp ý ${PEER_REVIEW_DAILY_LIMIT} bài. Mai quay lại nhé.`;
  }
  return null;
}

/** POST a peer review: 403 for your own work or before completing, 409 otherwise. */
export function assertCanGive(
  viewer: Viewer,
  input: {
    exerciseType: string;
    hasApproved: boolean;
    doneToday: number;
    submission: { userId: string; status: string };
    alreadyGiven: boolean;
  },
): void {
  if (input.submission.userId === viewer.id) {
    throw DomainError.forbidden('Bạn không góp ý chéo cho bài của chính mình được.');
  }
  const blocker = giveBlocker(input);
  if (blocker && !input.hasApproved) throw DomainError.forbidden(blocker);
  if (blocker) throw DomainError.conflict(blocker);
  if (input.submission.status !== 'awaiting_review') {
    throw DomainError.conflict('Bài này không còn chờ review nên không nhận góp ý nữa.');
  }
  if (input.alreadyGiven) throw DomainError.conflict('Bạn đã góp ý cho bài này rồi.');
}

/**
 * The notes must follow the exercise's rubric line by line, in order, so the author and
 * the mentor read them next to the same criteria. 422 otherwise.
 */
export function matchRubric(rubric: { criterion: string }[], notes: PeerNote[]): PeerNote[] {
  const same =
    notes.length === rubric.length &&
    rubric.every((line, i) => notes[i]?.criterion === line.criterion);
  if (!same) {
    throw new DomainError(
      'VALIDATION_FAILED',
      422,
      'Góp ý phải theo đúng các tiêu chí của bài. Hãy tải lại trang rồi thử lại.',
    );
  }
  return notes.map((n) => ({ criterion: n.criterion, note: n.note.trim() }));
}

export interface StoredPeerReview {
  id: string;
  submissionId: string;
  reviewerId: string;
  notes: unknown;
  summary: string;
  createdAt: Date;
  helpfulAt: Date | null;
  reportedAt: Date | null;
  reportReason: string | null;
  reportClosedAt: Date | null;
  hiddenAt: Date | null;
}

/** Reported, and no mentor or admin has hidden it or kept it yet. */
export function isReportOpen(
  row: Pick<StoredPeerReview, 'reportedAt' | 'reportClosedAt' | 'hiddenAt'>,
): boolean {
  return row.reportedAt !== null && row.reportClosedAt === null && row.hiddenAt === null;
}

/**
 * A "Hữu ích" mark from before today (Vietnam time) is already counted on the adviser's
 * profile, so it can no longer be undone: otherwise the author could undo it and watch
 * which profile count drops, and learn who wrote the advice (DATABASE §3.16k).
 */
export function isHelpfulLocked(helpfulAt: Date | null, now: Date): boolean {
  return helpfulAt !== null && helpfulAt < vnDayStart(now);
}

/**
 * Who may read the peer reviews of a submission: its author and staff. 403 for anyone
 * else, including other peer reviewers: advice is between the two of them and the mentor.
 */
export function assertCanRead(viewer: Viewer, authorId: string): void {
  if (viewer.id !== authorId && !isStaff(viewer)) {
    throw DomainError.forbidden('Bạn không xem được góp ý chéo của bài này.');
  }
}

/** Stored JSON → notes; anything malformed is skipped instead of failing the page. */
export function parseNotes(json: unknown): PeerNote[] {
  if (!Array.isArray(json)) return [];
  const notes: PeerNote[] = [];
  for (const item of json) {
    const n = item as Partial<PeerNote> | null;
    if (n && typeof n.criterion === 'string' && typeof n.note === 'string') {
      notes.push({ criterion: n.criterion, note: n.note });
    }
  }
  return notes;
}

/**
 * True when the viewer may learn who wrote the peer reviews, see hidden ones and moderate
 * them: staff, but not the author.
 */
export function seesReviewer(viewer: Viewer, authorId: string): boolean {
  return isStaff(viewer) && viewer.id !== authorId;
}

/**
 * One peer review as the viewer may see it. Anonymity (PRD R2): the reviewer's name
 * reaches staff only, and never the author, even when the author is a mentor.
 */
export function toPeerReviewView(
  row: StoredPeerReview,
  viewer: Viewer,
  authorId: string,
  reviewer: PersonRef | null,
  now: Date,
): PeerReviewView {
  const staff = seesReviewer(viewer, authorId);
  return {
    id: row.id,
    reviewer: staff ? reviewer : null,
    isMine: row.reviewerId === viewer.id,
    notes: parseNotes(row.notes),
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
    helpful: row.helpfulAt !== null,
    helpfulLocked: isHelpfulLocked(row.helpfulAt, now),
    report: row.reportedAt
      ? {
          reason: row.reportReason,
          reportedAt: row.reportedAt.toISOString(),
          open: isReportOpen(row),
        }
      : null,
    hidden: row.hiddenAt !== null,
    canReact: viewer.id === authorId,
    canModerate: staff,
  };
}

/**
 * Which waiting submission to offer: skip ones the viewer already reviewed, then the one
 * with the fewest peer reviews, oldest first on a tie (`rows` come oldest first). Spreads
 * advice over everyone instead of piling it on the first submission.
 */
export function pickCandidate<T extends { id: string }>(
  rows: T[],
  counts: Map<string, number>,
  reviewedByViewer: Set<string>,
): T | null {
  let best: T | null = null;
  let bestCount = Infinity;
  for (const row of rows) {
    if (reviewedByViewer.has(row.id)) continue;
    const count = counts.get(row.id) ?? 0;
    if (count < bestCount) {
      best = row;
      bestCount = count;
    }
  }
  return best;
}
