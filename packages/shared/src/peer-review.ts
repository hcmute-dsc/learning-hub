import { z } from 'zod';
import type { PersonRef } from './review';

/**
 * Peer review of project submissions (learning-hub#142). A member who has completed a
 * project gives advice on another member's submission that waits for a mentor. Advice
 * only: it never changes the submission's status. Anonymous by default: the author sees
 * "Một bạn cùng học", mentors and admins see who wrote it.
 */

/** Longest note on one rubric line. */
export const PEER_NOTE_MAX = 1000;
/** Longest overall comment. */
export const PEER_SUMMARY_MAX = 2000;
/** Peer reviews one member may give per day (Vietnam time). */
export const PEER_REVIEW_DAILY_LIMIT = 5;

export const peerReviewSchema = z
  .object({
    /** one entry per rubric line, in the rubric's order; a note may be empty */
    notes: z
      .array(
        z
          .object({
            criterion: z.string().min(1).max(200),
            note: z.string().trim().max(PEER_NOTE_MAX),
          })
          .strict(),
      )
      .max(30),
    summary: z.string().trim().min(1).max(PEER_SUMMARY_MAX),
  })
  .strict();
export type PeerReviewInput = z.infer<typeof peerReviewSchema>;

export interface PeerNote {
  criterion: string;
  note: string;
}

/** Longest reason when the author reports a peer review. */
export const PEER_REPORT_REASON_MAX = 300;

/** POST /peer-reviews/:id/report: the reason is optional; blank means none. */
export const peerReportSchema = z
  .object({ reason: z.string().trim().max(PEER_REPORT_REASON_MAX).optional() })
  .strict();
export type PeerReportInput = z.infer<typeof peerReportSchema>;

/** PUT /peer-reviews/:id/helpful: the author's "Hữu ích" on or off. */
export const peerHelpfulSchema = z.object({ helpful: z.boolean() }).strict();
export type PeerHelpfulInput = z.infer<typeof peerHelpfulSchema>;

/**
 * PUT /peer-reviews/:id/moderation (mentor, admin): hide it, show it again, or keep it
 * and close the author's report.
 */
export const PEER_MODERATION_ACTIONS = ['hide', 'unhide', 'dismiss'] as const;
export type PeerModerationAction = (typeof PEER_MODERATION_ACTIONS)[number];
export const peerModerationSchema = z.object({ action: z.enum(PEER_MODERATION_ACTIONS) }).strict();
export type PeerModerationInput = z.infer<typeof peerModerationSchema>;

/** The author's report on a peer review. */
export interface PeerReportInfo {
  reason: string | null;
  reportedAt: string;
  /** waiting for a mentor or admin to hide the advice or keep it */
  open: boolean;
}

/** One peer review as the viewer may see it. */
export interface PeerReviewView {
  id: string;
  /** null for the submission's author: shown as "Một bạn cùng học" */
  reviewer: PersonRef | null;
  /** true when the viewer wrote it */
  isMine: boolean;
  notes: PeerNote[];
  summary: string;
  createdAt: string;
  /** the author marked it "Hữu ích" */
  helpful: boolean;
  /** marked before today (Vietnam time): already counted, so it can no longer be undone */
  helpfulLocked: boolean;
  report: PeerReportInfo | null;
  /** hidden by staff; only staff ever receive hidden ones */
  hidden: boolean;
  /** the viewer is the author: may mark it helpful or report it */
  canReact: boolean;
  /** the viewer is a mentor or admin (not the author): may hide it or close the report */
  canModerate: boolean;
}

/** GET /peer-reviews/reports: one open report, for the mentors' review queue. */
export interface PeerReportItem {
  peerReviewId: string;
  submissionId: string;
  exerciseTitle: string;
  reason: string | null;
  reportedAt: string;
}

/**
 * GET /members/:login/peer-review-stats: public numbers only, no texts and no links.
 * A count, not a ranking.
 */
export interface PeerReviewStats {
  /** peer reviews this member gave that the submitter marked helpful */
  helpfulGiven: number;
}

/** A submission waiting for a mentor that the viewer may give advice on. */
export interface PeerCandidate {
  submissionId: string;
  attempt: number;
  sourceUrl: string | null;
  note: string | null;
  submittedAt: string;
}

/** GET /exercises/:id/peer-review: the "Góp ý cho bạn khác" panel. */
export interface PeerReviewInvite {
  /** the viewer has an approved submission of this exercise */
  completed: boolean;
  /** why the viewer cannot give peer reviews here, or null when they can */
  blocker: string | null;
  rubric: { criterion: string }[];
  doneToday: number;
  dailyLimit: number;
  candidate: PeerCandidate | null;
}
