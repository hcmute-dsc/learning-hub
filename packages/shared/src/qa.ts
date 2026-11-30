import { z } from 'zod';

/**
 * "Hỏi đáp" (learning-hub#139): public questions and answers under each lesson and exercise.
 * Tables `questions` and `answers` (DATABASE.md). Mentors and admins hide posts; on an
 * exercise, answers stay hidden from members who have not completed it (spoilers).
 */

export const QA_TARGETS = ['lesson', 'exercise'] as const;
export type QaTarget = (typeof QA_TARGETS)[number];

export const QUESTION_STATUSES = ['open', 'resolved', 'hidden'] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];

export const QA_TITLE_MAX = 150;
export const QA_BODY_MAX = 4000;
/** Questions plus answers one member may post in 24 hours. */
export const QA_DAILY_LIMIT = 20;

const body = z.string().trim().min(1, 'Hãy viết nội dung').max(QA_BODY_MAX);

export const qaTargetSchema = z
  .object({ kind: z.enum(QA_TARGETS), id: z.string().uuid() })
  .strict();
export type QaTargetInput = z.infer<typeof qaTargetSchema>;

/** GET /api/v1/qa/questions?kind=&id= (any signed-in member) */
export const qaListQuerySchema = qaTargetSchema;

/** POST /api/v1/qa/questions → 201 { data: { id } } */
export const createQuestionSchema = z
  .object({
    target: qaTargetSchema,
    title: z
      .string()
      .trim()
      .max(QA_TITLE_MAX)
      .optional()
      .transform((v) => v || undefined),
    body,
  })
  .strict();
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;

/** POST /api/v1/qa/questions/:id/answers → 201 { data: { id } } */
export const createAnswerSchema = z.object({ body }).strict();
export type CreateAnswerInput = z.infer<typeof createAnswerSchema>;

/**
 * PATCH /api/v1/qa/questions/:id: `resolved` by the asker or staff, `hidden` by staff.
 * Exactly one field, so each click is one clear change (and one audit line).
 */
export const updateQuestionSchema = z.union([
  z.object({ resolved: z.boolean() }).strict(),
  z.object({ hidden: z.boolean() }).strict(),
]);
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;

/** PATCH /api/v1/qa/answers/:id: `helpful` by the asker or staff, `hidden` by staff. */
export const updateAnswerSchema = z.union([
  z.object({ helpful: z.boolean() }).strict(),
  z.object({ hidden: z.boolean() }).strict(),
]);
export type UpdateAnswerInput = z.infer<typeof updateAnswerSchema>;

/** Author of a post: login and name only, never an email. */
export interface QaAuthor {
  githubLogin: string;
  displayName: string;
  avatarUrl: string | null;
  /** mentor or admin: shown as a small "Mentor" tag */
  staff: boolean;
}

export interface AnswerView {
  id: string;
  author: QaAuthor;
  /** null when hidden from this viewer as a spoiler (`spoilerHidden`) */
  body: string | null;
  helpful: boolean;
  /** hidden by a mentor or admin; only staff receive hidden answers */
  hidden: boolean;
  mine: boolean;
  createdAt: string;
}

export interface QuestionView {
  id: string;
  author: QaAuthor;
  title: string | null;
  body: string;
  status: QuestionStatus;
  mine: boolean;
  /** the viewer may mark it resolved and mark answers helpful (the asker or staff) */
  canResolve: boolean;
  answers: AnswerView[];
  createdAt: string;
}

/** GET /api/v1/qa/questions → { data: QaThread } */
export interface QaThread {
  /** unanswered open questions first, then newest first */
  questions: QuestionView[];
  /** the viewer may hide posts (mentor or admin) */
  canModerate: boolean;
  /** answers on this exercise are hidden until the viewer completes it */
  spoilerHidden: boolean;
}
