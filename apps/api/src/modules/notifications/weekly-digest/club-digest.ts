import {
  CLUB_DIGEST_NOTE_MAX,
  hasNews,
  type ClubDigest,
  type ClubDigestFinisher,
} from '@hub/shared';
import type { ClubWeekFacts } from '../../leaderboard/club-week.reader';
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

export function digestFromFacts(facts: ClubWeekFacts): ClubDigest {
  return {
    finishers: groupFinishers(facts),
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

  const note = input.note.trim() ? escapeDiscord(input.note, CLUB_DIGEST_NOTE_MAX) : '';
  let track = '';
  if (digest.topTrack) {
    const t = digest.topTrack;
    track = `**🔥 Track sôi nổi nhất:** ${escapeDiscord(t.title, 80)} — ${t.completions} bài hoàn thành bởi ${t.members} thành viên`;
  }
  let review = '';
  if (digest.reviews.count > 0) {
    const top = digest.reviews.topMentor;
    const thanks = top
      ? ` Cảm ơn mentor **${escapeDiscord(top.displayName, 60)}** (${top.count} bài)!`
      : '';
    review = `**📝 Review:** ${digest.reviews.count} bài đã được review.${thanks}`;
  }
  // Discord refuses an embed description over 4096 characters: the names get what is left.
  const budget = DESCRIPTION_MAX - [note, track, review].join('\n\n').length - 40;
  const blocks = [note, finishersBlock(finishers, budget), track, review].filter(Boolean);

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
