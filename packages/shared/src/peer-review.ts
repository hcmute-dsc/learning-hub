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
