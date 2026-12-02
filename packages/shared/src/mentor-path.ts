import { z } from 'zod';
import { TRACK_SLUG_PATTERN, type PersonRef } from './review';

/**
 * Lộ trình từ thành viên lên mentor (learning-hub#143, DATABASE §3.16n). A member who
 * completed a track and helped others sees "Đăng ký làm mentor" for that track; an admin
 * approves or rejects on /admin/mentors. The conditions are a suggestion shown to members:
 * admins can still give the mentor role by hand.
 */

/**
 * Answers in Hỏi đáp marked helpful (club-wide). "Người giúp đỡ" needs 1 (QA_HELPER_MIN);
 * a mentor answers questions every week, so 3 shows a habit rather than one lucky answer,
 * and stays reachable in one term for a club of a few dozen active members.
 */
export const MENTOR_PATH_MIN_HELPFUL_ANSWERS = 3;

/**
 * Peer reviews given that the submitter marked helpful (#142). Lower than answers: peer
 * reviews exist only on project exercises, so there are far fewer chances to give one.
 * Two shows the member can read someone's work and advise kindly, the core of reviewing.
 */
export const MENTOR_PATH_MIN_HELPFUL_PEER_REVIEWS = 2;

/** Longest motivation a member writes when applying. */
export const MENTOR_MOTIVATION_MAX = 500;
/** Longest note an admin writes when rejecting. */
export const MENTOR_DECISION_NOTE_MAX = 500;

export const MENTOR_APPLICATION_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type MentorApplicationStatus = (typeof MENTOR_APPLICATION_STATUSES)[number];

/** POST /me/mentor-applications */
export const mentorApplicationSchema = z
  .object({
    trackSlug: z.string().max(80).regex(TRACK_SLUG_PATTERN),
    /** optional: an empty text is stored as null */
    motivation: z
      .string()
      .trim()
      .max(MENTOR_MOTIVATION_MAX)
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .strict();
export type MentorApplicationInput = z.input<typeof mentorApplicationSchema>;

/** POST /admin/mentors/applications/:id/approve */
export const approveMentorApplicationSchema = z
  .object({
    /** "Mentor tập sự" for the first term; an admin clears it later on /admin/mentors */
    trainee: z.boolean().default(true),
    /** a current mentor of the same track who guides the trainee; none on a new track */
    guideMentorId: z.string().uuid().nullable().default(null),
  })
  .strict();
export type ApproveMentorApplicationInput = z.input<typeof approveMentorApplicationSchema>;

/** POST /admin/mentors/applications/:id/reject */
export const rejectMentorApplicationSchema = z
  .object({
    /** shown to the applicant on their profile; optional */
    note: z
      .string()
      .trim()
      .max(MENTOR_DECISION_NOTE_MAX)
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .strict();
export type RejectMentorApplicationInput = z.input<typeof rejectMentorApplicationSchema>;

/** One condition and how far the member is. `need` is 1 for "track completed". */
export interface MentorPathCondition {
  key: 'track_completed' | 'helpful_answers' | 'helpful_peer_reviews';
  have: number;
  need: number;
  met: boolean;
}

/**
 * What the member can do for one track:
 * - `not_eligible`: a condition is still missing;
 * - `can_apply`: show "Đăng ký làm mentor";
 * - `pending`: an application waits for an admin;
 * - `mentor`: already in charge of the track.
 */
export type MentorPathState = 'not_eligible' | 'can_apply' | 'pending' | 'mentor';

export interface MentorPathTrack {
  slug: string;
  title: string;
  /** ISO date-time the member completed it, or null when assigned as mentor without completing it */
  completedAt: string | null;
  state: MentorPathState;
  /** the member's latest application for this track, to show an admin's note */
  lastApplication: {
    status: MentorApplicationStatus;
    createdAt: string;
    decidedAt: string | null;
    note: string | null;
  } | null;
}

/**
 * GET /me/mentor-path → { data: MentorPathView }. Only the caller's own numbers: nobody
 * else sees this card (/u/<login> shows it to the owner only).
 */
export interface MentorPathView {
  /** helpful answers and peer reviews count club-wide, the same for every track */
  conditions: MentorPathCondition[];
  /** completed or currently-mentored active tracks, catalog order */
  tracks: MentorPathTrack[];
}

/** One pending application on /admin/mentors. */
export interface AdminMentorApplication {
  id: string;
  applicant: PersonRef;
  track: { slug: string; title: string };
  motivation: string | null;
  createdAt: string;
  /** the applicant's numbers today, so the admin need not look them up */
  helpfulAnswers: number;
  helpfulPeerReviews: number;
  /** current mentors of the track, for the "mentor hướng dẫn" picker */
  guides: PersonRef[];
}

/**
 * GET /members/:login/mentor-trainee → { data: MentorTraineeStatus }. Tracks where the
 * member is "Mentor tập sự" today; empty when they are not (the label is hidden).
 */
export interface MentorTraineeStatus {
  tracks: { slug: string; title: string; guide: PersonRef | null }[];
}
