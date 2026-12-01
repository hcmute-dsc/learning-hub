import { z } from 'zod';
import type { PersonRef } from './review';

/**
 * "Lời giải cộng đồng" (learning-hub#40, like Exercism's community solutions). A member
 * shares one of their finished submissions of a code or project exercise; members who
 * completed the same exercise see the shared ones. Column `submissions.shared_at`
 * (DATABASE.md), view rights in SECURITY.md §2.
 */

/**
 * Submission kinds that carry something to read: a GitHub PR or commit (code and SQL
 * exercises) or a project link. Quiz answers would give the quiz away, and a self-check
 * has nothing in it.
 */
export const SHAREABLE_SOURCE_TYPES = ['github_pr', 'github_commit', 'link'] as const;
export type ShareableSourceType = (typeof SHAREABLE_SOURCE_TYPES)[number];

/** PUT /api/v1/submissions/:id/share → { data: { shared } }. Owner only; off by default. */
export const shareSubmissionSchema = z.object({ shared: z.boolean() }).strict();
export type ShareSubmissionInput = z.infer<typeof shareSubmissionSchema>;

/** One member's shared solution: their newest shared submission that completed the exercise. */
export interface CommunitySolution {
  submissionId: string;
  /** GitHub login, name and avatar only; never the email */
  member: PersonRef;
  sourceType: ShareableSourceType;
  sourceUrl: string;
  submittedAt: string;
  /** the viewer's own solution */
  mine: boolean;
}

/** GET /api/v1/exercises/:id/community-solutions → { data: CommunitySolutions } */
export interface CommunitySolutions {
  /** false for quiz and self_check exercises: nothing to share there */
  applies: boolean;
  /** the viewer completed the exercise, or is a mentor/admin (same rule as the reference solution) */
  unlocked: boolean;
  /** how many members share a solution; shown even while locked */
  total: number;
  /** newest first; empty while locked */
  solutions: CommunitySolution[];
}
