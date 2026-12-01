import { z } from 'zod';

/**
 * Weekly club digest on Discord (learning-hub#137): what the club learned last week,
 * posted by an admin from /admin/leaderboard after a preview. Only members who turned on
 * the leaderboard (ADR-08) are named; mentors are staff and may be named.
 */

export const CLUB_DIGEST_NOTE_MAX = 500;

/** A member who finished a chapter (module) or a whole track last week. */
export interface ClubDigestFinisher {
  user: { id: string; displayName: string };
  /** chapter titles, in the order they were finished */
  chapters: string[];
  /** track titles */
  tracks: string[];
}

/**
 * Work a mentor praised last week (learning-hub#153): an approved review whose rubric
 * score is at least DIGEST_PRAISE_MIN_PERCENT. There is no separate "praise" button, so a
 * (near) full rubric score is the mentor's praise. Opted-in members only, one per member.
 */
export interface ClubDigestPraised {
  user: { id: string; displayName: string };
  /** exercise title */
  exercise: string;
  /** the mentor who reviewed it (staff: naming them is fine) */
  mentor: string;
}

/** Rubric score (percent) from which an approved review counts as praise. */
export const DIGEST_PRAISE_MIN_PERCENT = 90;
/** Praised works in one digest. */
export const DIGEST_MAX_PRAISED = 2;

/**
 * Below this many members the top track's member count is left out of the Discord post:
 * on a small track "by 1 member" tells who it was, and they may not have opted in (#153).
 */
export const TOP_TRACK_MIN_MEMBERS = 3;

export interface ClubDigest {
  /** opted-in members only */
  finishers: ClubDigestFinisher[];
  /** at most DIGEST_MAX_PRAISED, opted-in members only, best score first */
  praised: ClubDigestPraised[];
  /** the track with the most exercises completed last week, by every member (counts only) */
  topTrack: { title: string; slug: string; completions: number; members: number } | null;
  /** finished reviews last week, and the mentor who did the most */
  reviews: { count: number; topMentor: { displayName: string; count: number } | null };
}

/**
 * True when the digest has something to say once `hiddenUserIds` are left out. The API
 * refuses to post without news; the admin page greys out the button with the same rule.
 */
export function hasNews(digest: ClubDigest, hiddenUserIds: string[] = []): boolean {
  const hidden = new Set(hiddenUserIds);
  return (
    digest.finishers.some((f) => !hidden.has(f.user.id)) ||
    digest.praised.some((p) => !hidden.has(p.user.id)) ||
    digest.topTrack !== null ||
    digest.reviews.count > 0
  );
}

/**
 * GET /api/v1/admin/club-digest → { data: ClubDigestStatus } (admin only). POST …/post
 * and POST …/update take ClubDigestInput and return it too. Always about last week
 * (Monday → Monday, Vietnam time), the same week as the leaderboard post.
 */
export interface ClubDigestStatus {
  /** ISO week, e.g. "2026-W47" */
  weekId: string;
  startsAt: string;
  /** exclusive */
  endsAt: string;
  /** false when the club webhook is not configured */
  enabled: boolean;
  /** posting: a request is sending it right now */
  state: 'not_posted' | 'posting' | 'posted';
  postedAt: string | null;
  /**
   * false when the post is on Discord but its message id could not be saved: the week
   * stays "posted" (never posted twice), but "Cập nhật" cannot find the message.
   */
  editable: boolean;
  updatedAt: string | null;
  /** the admin's note and hidden members of the post on Discord (empty before posting) */
  note: string;
  hiddenUserIds: string[];
  /** the digest computed now, with every finisher (hidden ones included) */
  preview: ClubDigest;
}

/** ISO week id, e.g. "2026-W47". */
export const CLUB_DIGEST_WEEK_ID = /^[0-9]{4}-W[0-9]{2}$/;

/** What the admin edits before posting or updating. */
export const clubDigestInputSchema = z.object({
  /**
   * The week the admin previewed. The API answers 409 (errors[0].path "weekId") when last
   * week is another one by now, e.g. the page was opened on Sunday and posted on Monday.
   */
  weekId: z.string().regex(CLUB_DIGEST_WEEK_ID),
  /** a short opening line, shown above the digest */
  note: z.string().trim().max(CLUB_DIGEST_NOTE_MAX).default(''),
  /** finishers left out of the post (a member asked not to be named) */
  hiddenUserIds: z.array(z.string().uuid()).max(200).default([]),
});

export type ClubDigestInput = z.infer<typeof clubDigestInputSchema>;
