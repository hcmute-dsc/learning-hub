import { z } from 'zod';
import type { GlossaryTerm, QuizQuestionView } from './learning';

/**
 * "Ôn tập 5 phút" (learning-hub#141): spaced repetition of glossary terms of completed
 * lessons and questions of completed quizzes. Personal practice only: it never counts on
 * the leaderboard and never creates a submission.
 */

/** Days until the next review after a right answer, by step. A wrong answer goes back to 1 day. */
export const SPACED_REVIEW_INTERVAL_DAYS = [1, 3, 7, 21] as const;

/** Most cards in one session ("5 phút"). */
export const SPACED_REVIEW_SESSION_SIZE = 10;

export const SPACED_REVIEW_KINDS = ['glossary', 'quiz'] as const;
export type SpacedReviewKind = (typeof SPACED_REVIEW_KINDS)[number];

/** One card to review. A quiz card never carries its answer before the member answers. */
export type SpacedReviewCardView = {
  id: string;
  track: { slug: string; title: string };
} & (
  | { kind: 'glossary'; term: GlossaryTerm }
  | { kind: 'quiz'; exercise: { id: string; title: string }; question: QuizQuestionView }
);

/** GET /api/v1/me/spaced-review/summary → { data } (dashboard widget, writes nothing) */
export interface SpacedReviewSummary {
  /** false when the member turned the review off in /settings */
  enabled: boolean;
  /** cards due today, new cards included */
  dueCount: number;
}

/** GET /api/v1/me/spaced-review → { data }: today's session, at most SESSION_SIZE cards */
export interface SpacedReviewSession extends SpacedReviewSummary {
  cards: SpacedReviewCardView[];
}

/** POST /api/v1/me/spaced-review/cards/:id/answer */
export const spacedReviewAnswerSchema = z.discriminatedUnion('kind', [
  /** glossary card: the member grades themselves ("Nhớ" / "Quên") */
  z.object({ kind: z.literal('glossary'), remembered: z.boolean() }).strict(),
  /** quiz card: same answer shapes as quizAttemptSchema, graded by the server */
  z
    .object({
      kind: z.literal('quiz'),
      answer: z.union([
        z.number().int().min(0),
        z.array(z.number().int().min(0)).max(50),
        z.string().max(500),
      ]),
    })
    .strict(),
]);
export type SpacedReviewAnswerInput = z.infer<typeof spacedReviewAnswerSchema>;

/** → { data } */
export interface SpacedReviewAnswerResult {
  correct: boolean;
  /** Vietnam day of the next review, YYYY-MM-DD */
  nextDueOn: string;
  intervalDays: number;
  /** quiz cards only: the right answer and its explanation */
  quiz?: { correctAnswer: number | number[] | string[]; explanation: string | null };
}

/** PUT /api/v1/me/spaced-review/settings → { data: { enabled } }. On by default. */
export const spacedReviewSettingsSchema = z.object({ enabled: z.boolean() }).strict();
export type SpacedReviewSettings = z.infer<typeof spacedReviewSettingsSchema>;
