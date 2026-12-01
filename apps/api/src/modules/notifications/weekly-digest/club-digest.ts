import {
  CLUB_DIGEST_NOTE_MAX,
  DIGEST_MAX_PRAISED,
  DIGEST_PRAISE_MIN_PERCENT,
  hasNews,
  TOP_TRACK_MIN_MEMBERS,
  type ClubDigest,
  type ClubDigestFinisher,
  type ClubDigestPraised,
} from '@hub/shared';
import type { ApprovedReview, ClubWeekFacts } from '../../leaderboard/club-week.reader';
import { escapeDiscord } from '../messages';
import type { ClubPost } from '../ports/notification-channel';

/**
 * Weekly club digest on the club Discord channel (learning-hub#137). Pure functions,
 * tested in club-digest.spec.ts: the reader loads the week's facts, these decide what
 * the admin previews and what Discord gets.
 */

/** Names in one post; the rest are counted ("và 3 bạn khác"). */
export const DIGEST_MAX_FINISHERS = 15;
/** Chapters listed per member; the rest are counted. */
const MAX_CHAPTERS = 3;
const EMBED_COLOR = 0xf26b1d;
/** Discord's limit for an embed description. */
const DESCRIPTION_MAX = 4096;

/** One entry per member, in the order of their first finish of the week. */
export function groupFinishers(
  facts: Pick<ClubWeekFacts, 'chapters' | 'tracks'>,
): ClubDigestFinisher[] {
  const byUser = new Map<string, ClubDigestFinisher & { first: number }>();
  const entry = (userId: string, displayName: string, at: Date) => {
    let found = byUser.get(userId);
    if (!found) {
      found = { user: { id: userId, displayName }, chapters: [], tracks: [], first: at.getTime() };
      byUser.set(userId, found);
    }
    found.first = Math.min(found.first, at.getTime());
    return found;
  };
  for (const c of facts.chapters)
    entry(c.userId, c.displayName, c.finishedAt).chapters.push(c.title);
  for (const t of facts.tracks) entry(t.userId, t.displayName, t.finishedAt).tracks.push(t.title);
  return [...byUser.values()]
    .sort((a, b) => a.first - b.first)
    .map(({ first: _first, ...finisher }) => finisher);
}

/** Most exercises completed; ties go to more members, then to the title (stable output). */
export function mostActiveTrack(rows: ClubWeekFacts['trackActivity']): ClubDigest['topTrack'] {
  const sorted = [...rows]
    .filter((r) => r.completions > 0)
    .sort(
      (a, b) =>
        b.completions - a.completions || b.members - a.members || a.title.localeCompare(b.title),
    );
  return sorted[0] ?? null;
}

/** Total finished reviews and the mentor who did the most (ties: by name). */
export function reviewSummary(rows: ClubWeekFacts['reviewers']): ClubDigest['reviews'] {
  let count = 0;
  for (const r of rows) count += r.count;
  const top = [...rows].sort(
    (a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName),
  )[0];
  return { count, topMentor: top && top.count > 0 ? top : null };
}

/**
 * Rubric score in percent (rounded), like rubricTotal in reviews/review-rules.ts; null
 * when the stored scores are not a usable [{ weight, score }] list.
 */
export function rubricPercent(stored: unknown): number | null {
  if (!Array.isArray(stored)) return null;
  let earned = 0;
  let possible = 0;
  for (const line of stored as { weight?: unknown; score?: unknown }[]) {
    if (typeof line?.weight !== 'number' || typeof line?.score !== 'number') return null;
    earned += line.score;
    possible += line.weight;
  }
  return possible > 0 ? Math.round((earned / possible) * 100) : null;
}

/**
 * "Bài được mentor khen" (learning-hub#153): approved reviews scored at least
 * DIGEST_PRAISE_MIN_PERCENT on the rubric. Best score first, then the earliest review;
 * one work per member, at most `max`.
 */
export function praisedWork(
  reviews: ApprovedReview[],
  max: number = DIGEST_MAX_PRAISED,
): ClubDigestPraised[] {
  const scored = reviews
    .map((r) => ({ r, percent: rubricPercent(r.rubricScores) }))
    .filter(
      (x): x is { r: ApprovedReview; percent: number } =>
        x.percent !== null && x.percent >= DIGEST_PRAISE_MIN_PERCENT,
    )
    .sort((a, b) => b.percent - a.percent || a.r.reviewedAt.getTime() - b.r.reviewedAt.getTime());
  const seen = new Set<string>();
  const praised: ClubDigestPraised[] = [];
  for (const { r } of scored) {
    if (seen.has(r.userId)) continue;
    seen.add(r.userId);
    praised.push({
      user: { id: r.userId, displayName: r.displayName },
      exercise: r.exercise,
      mentor: r.mentor,
    });
    if (praised.length === max) break;
  }
  return praised;
}

export function digestFromFacts(facts: ClubWeekFacts): ClubDigest {
  return {
    finishers: groupFinishers(facts),
    praised: praisedWork(facts.approvedReviews),
    topTrack: mostActiveTrack(facts.trackActivity),
    reviews: reviewSummary(facts.reviewers),
  };
}

function quoted(titles: string[], max: number): string {
  const shown = titles.slice(0, max).map((t) => `“${escapeDiscord(t, 80)}”`);
  const more = titles.length - shown.length;
  return more > 0 ? `${shown.join(', ')} và ${more} chặng khác` : shown.join(', ');
}

/** At most DIGEST_MAX_FINISHERS names within `budget` characters; the rest are counted. */
function finishersBlock(finishers: ClubDigestFinisher[], budget: number): string {
  if (!finishers.length) return '';
  const lines = ['**🎓 Vừa hoàn thành**'];
  let used = lines[0].length;
  let shown = 0;
  for (const f of finishers.slice(0, DIGEST_MAX_FINISHERS)) {
    const line = finisherLine(f);
    if (used + line.length + 1 > budget) break;
    lines.push(line);
    used += line.length + 1;
    shown++;
  }
  const more = finishers.length - shown;
  if (more > 0) lines.push(`… và ${more} bạn khác`);
  return lines.join('\n');
}

function finisherLine(f: ClubDigestFinisher): string {
  const parts: string[] = [];
  if (f.tracks.length) parts.push(`về đích track ${quoted(f.tracks, MAX_CHAPTERS)}`);
  if (f.chapters.length) parts.push(`xong chặng ${quoted(f.chapters, MAX_CHAPTERS)}`);
  return `• **${escapeDiscord(f.user.displayName, 60)}** ${parts.join('; ')}`;
}

function praisedBlock(praised: ClubDigestPraised[]): string {
  if (!praised.length) return '';
  const lines = praised.map(
    (p) =>
      `• **${escapeDiscord(p.user.displayName, 60)}** — bài “${escapeDiscord(p.exercise, 80)}” (mentor ${escapeDiscord(p.mentor, 60)})`,
  );
  return ['**🌟 Được mentor khen**', ...lines].join('\n');
}

/** "Track sôi nổi nhất" line; the member count only from TOP_TRACK_MIN_MEMBERS up. */
export function topTrackLine(topTrack: ClubDigest['topTrack']): string {
  if (!topTrack) return '';
  const by = topTrack.members >= TOP_TRACK_MIN_MEMBERS ? ` bởi ${topTrack.members} thành viên` : '';
  return `**🔥 Track sôi nổi nhất:** ${escapeDiscord(topTrack.title, 80)} — ${topTrack.completions} bài hoàn thành${by}`;
}

/**
 * The Discord post, or null when there is nothing to say. Members in `hiddenUserIds`
 * are left out. Nobody is pinged: the digest names, the leaderboard post tags.
 */
export function buildDigestPost(input: {
  weekId: string;
  digest: ClubDigest;
  note: string;
  hiddenUserIds: string[];
  hubUrl: string;
}): ClubPost | null {
  const { digest } = input;
  if (!hasNews(digest, input.hiddenUserIds)) return null;
  const hidden = new Set(input.hiddenUserIds);
  const finishers = digest.finishers.filter((f) => !hidden.has(f.user.id));
  const praised = praisedBlock(digest.praised.filter((p) => !hidden.has(p.user.id)));

  const note = input.note.trim() ? escapeDiscord(input.note, CLUB_DIGEST_NOTE_MAX) : '';
  const track = topTrackLine(digest.topTrack);
  let review = '';
  if (digest.reviews.count > 0) {
    const top = digest.reviews.topMentor;
    const thanks = top
      ? ` Cảm ơn mentor **${escapeDiscord(top.displayName, 60)}** (${top.count} bài)!`
      : '';
    review = `**📝 Review:** ${digest.reviews.count} bài đã được review.${thanks}`;
  }
  // Discord refuses an embed description over 4096 characters: the names get what is left.
  const budget = DESCRIPTION_MAX - [note, praised, track, review].join('\n\n').length - 40;
  const blocks = [note, finishersBlock(finishers, budget), praised, track, review].filter(Boolean);

  return {
    content: '📰 Bản tin tuần của HCMUTE DSC',
    embeds: [
      {
        title: `📰 Bản tin tuần ${input.weekId}`,
        url: input.hubUrl,
        description: blocks.join('\n\n'),
        color: EMBED_COLOR,
        footer: {
          text: 'Chỉ nêu tên thành viên tự bật bảng xếp hạng trên Learning Hub. Tính theo tuần giờ Việt Nam.',
        },
      },
    ],
    mentionUserIds: [],
  };
}
