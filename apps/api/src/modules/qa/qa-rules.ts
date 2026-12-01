import {
  QA_DAILY_LIMIT,
  QA_HELPER_MIN,
  type QaPost,
  type QaTarget,
  type QuestionStatus,
  type Role,
} from '@hub/shared';
import type { Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors';

/**
 * Rules of "Hỏi đáp" (learning-hub#139). Pure functions, tested in qa-rules.spec.ts.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Mentors and admins moderate (hide posts) and always see answers on exercises. */
export function isQaStaff(roles: readonly Role[]): boolean {
  return roles.includes('mentor') || roles.includes('admin');
}

/** Start of the 24 hours counted by the daily limit. */
export function dailyLimitSince(now: Date): Date {
  return new Date(now.getTime() - DAY_MS);
}

/**
 * At most QA_DAILY_LIMIT posts (questions plus answers) per member in 24 hours, so one
 * person (or a script with their cookie) cannot flood a lesson. `postedLastDay` = posts
 * already written since `dailyLimitSince(now)`.
 */
export function assertUnderDailyLimit(postedLastDay: number, limit = QA_DAILY_LIMIT): void {
  if (postedLastDay >= limit) {
    throw new DomainError(
      'RATE_LIMITED',
      429,
      `Bạn đã đăng ${limit} câu hỏi và câu trả lời trong 24 giờ qua. Hãy thử lại sau nhé.`,
    );
  }
}

/**
 * Spoilers: answers under an exercise often contain the solution, so a member sees them
 * only once they completed that exercise. Staff always see them, and everyone sees their
 * own answers. The asker sees the answers to their own question: they asked because they
 * are stuck on this exercise, and the answers were written for them (the bell sends them
 * there). Lessons have nothing to spoil.
 */
export function canSeeAnswerBody(v: {
  kind: QaTarget;
  staff: boolean;
  completed: boolean;
  isAuthor: boolean;
  isAsker: boolean;
}): boolean {
  return v.kind === 'lesson' || v.staff || v.completed || v.isAuthor || v.isAsker;
}

/** The asker and staff mark a question resolved and an answer helpful. */
export function canResolve(v: { staff: boolean; isAsker: boolean }): boolean {
  return v.staff || v.isAsker;
}

/** Members never see hidden posts; staff see them, marked, so they can show them again. */
export function isVisible(v: { hidden: boolean; staff: boolean }): boolean {
  return v.staff || !v.hidden;
}

/** A hidden question takes no answers and no status change except "show again". */
export function assertNotHidden(status: QuestionStatus): void {
  if (status === 'hidden') throw DomainError.notFound('Question');
}

/** Status after "hide" or "show again": a question shown again starts open. */
export function statusAfterHide(hidden: boolean): QuestionStatus {
  return hidden ? 'hidden' : 'open';
}

/** Resolve or reopen: only between open and resolved, and a repeat is a 409. */
export function assertResolveChange(from: QuestionStatus, resolved: boolean): QuestionStatus {
  assertNotHidden(from);
  const to: QuestionStatus = resolved ? 'resolved' : 'open';
  if (from === to) {
    throw DomainError.conflict(resolved ? 'Câu hỏi đã được giải quyết.' : 'Câu hỏi đang mở.');
  }
  return to;
}

/** The asker hears about a new answer, unless they answered their own question. */
export function notifiesAsker(askerId: string, answererId: string): boolean {
  return askerId !== answererId;
}

/**
 * Order on the page: open questions without a visible answer first (they need help),
 * then the newest first. `answerCount` counts answers the viewer can see.
 */
export function orderQuestions<
  T extends { status: QuestionStatus; answerCount: number; createdAt: Date; id: string },
>(questions: T[]): T[] {
  const waiting = (q: T) => (q.status === 'open' && q.answerCount === 0 ? 0 : 1);
  return [...questions].sort(
    (a, b) =>
      waiting(a) - waiting(b) ||
      b.createdAt.getTime() - a.createdAt.getTime() ||
      b.id.localeCompare(a.id),
  );
}

/** Where the question is in the web app (its card has id `q-<id>`). */
export function questionLink(kind: QaTarget, targetId: string, questionId: string): string {
  const page = kind === 'lesson' ? 'lessons' : 'exercises';
  return `/${page}/${targetId}#q-${questionId}`;
}

// ---------------------------------------------------------------- part 2: reports

/**
 * A member reports a post they can read, and never their own (they can ask staff instead).
 * Hidden posts are a 404, like everywhere else for members; an answer still covered as a
 * spoiler cannot be judged, so it cannot be reported either.
 */
export function assertCanReport(v: {
  post: QaPost;
  hidden: boolean;
  isAuthor: boolean;
  bodyVisible: boolean;
}): void {
  if (v.hidden) throw DomainError.notFound(v.post === 'question' ? 'Question' : 'Answer');
  if (v.isAuthor) throw DomainError.forbidden('Bạn không tự báo cáo bài của mình được.');
  if (!v.bodyVisible) {
    throw DomainError.forbidden('Làm xong bài tập để xem và báo cáo câu trả lời này.');
  }
}

export const alreadyReported = () => DomainError.conflict('Bạn đã báo cáo bài này rồi.');

/** Post text for the staff lists: one line, cut at `max` characters. */
export function excerpt(text: string, max = 200): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/**
 * Open reports grouped by post, the post reported first at the top (it waited longest).
 * Rows arrive oldest first; each group keeps that order.
 */
export function groupReports<T extends { post: QaPost; postId: string; createdAt: Date }>(
  rows: T[],
): { post: QaPost; postId: string; reports: T[] }[] {
  const groups = new Map<string, { post: QaPost; postId: string; reports: T[] }>();
  for (const row of [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const key = `${row.post}:${row.postId}`;
    const group = groups.get(key) ?? { post: row.post, postId: row.postId, reports: [] };
    group.reports.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}

// ------------------------------------------------- part 2: unanswered, helpers

/**
 * Which tracks' unanswered questions a staff member sees: admins every track; a mentor
 * the tracks they are in charge of (learning-hub#120), possibly none.
 */
export function unansweredScope<T extends { id: string }>(
  roles: readonly Role[],
  mentorTracks: T[],
): 'all' | T[] {
  return roles.includes('admin') ? 'all' : mentorTracks;
}

/**
 * Unanswered: still open (not resolved, not hidden) with no answer members can see (an
 * answer staff hid does not count), in an active track within `trackIds`.
 */
export function unansweredWhere(trackIds: 'all' | string[]) {
  return {
    status: 'open',
    answers: { none: { hidden: false } },
    track: { status: 'active' },
    ...(trackIds === 'all' ? {} : { trackId: { in: trackIds } }),
  } satisfies Prisma.QuestionWhereInput;
}

/** "Người giúp đỡ" on the profile: at least QA_HELPER_MIN answers marked helpful. */
export function isHelper(helpfulAnswers: number, min = QA_HELPER_MIN): boolean {
  return helpfulAnswers >= min;
}
