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
  /** open reports on it; only staff get a number, members always 0 */
  reportCount: number;
  /** the viewer already reported it (the "Báo cáo" button becomes "Đã báo cáo") */
  reportedByMe: boolean;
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
  /** open reports on it; only staff get a number, members always 0 */
  reportCount: number;
  reportedByMe: boolean;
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

// ------------------------------------------- part 2: reports, helpers, staff list (#139)

/** A post in "Hỏi đáp": a question or one of its answers. */
export const QA_POSTS = ['question', 'answer'] as const;
export type QaPost = (typeof QA_POSTS)[number];

export const QA_REPORT_REASON_MAX = 300;

/**
 * POST /api/v1/qa/questions/:id/report and /qa/answers/:id/report → 201 { data: { id } }.
 * Any member, once per post, never their own post. The reason is optional.
 */
export const createQaReportSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(QA_REPORT_REASON_MAX)
      .optional()
      .transform((v) => v || undefined),
  })
  .strict();
export type CreateQaReportInput = z.infer<typeof createQaReportSchema>;

/** POST /api/v1/qa/reports/dismiss (mentor, admin) → 204: keep the post, close its reports. */
export const dismissQaReportsSchema = z
  .object({ post: z.enum(QA_POSTS), id: z.string().uuid() })
  .strict();
export type DismissQaReportsInput = z.infer<typeof dismissQaReportsSchema>;

/** Where a post lives, for the staff lists. */
export interface QaPlace {
  kind: QaTarget;
  /** lesson or exercise title; null when it is no longer published */
  title: string | null;
  /** path to the question on its page */
  link: string;
  track: { slug: string; title: string };
}

/** One reported post with its open reports. */
export interface QaReportedPost {
  post: QaPost;
  id: string;
  questionId: string;
  author: QaAuthor;
  /** the post text, cut short; staff can already read every post */
  excerpt: string;
  /** already hidden (e.g. the question of a reported answer): only "dismiss" is left */
  hidden: boolean;
  place: QaPlace;
  reports: { reporter: string; reason: string | null; createdAt: string }[];
}

/** One open question with no visible answer yet. */
export interface QaUnansweredQuestion {
  id: string;
  title: string | null;
  excerpt: string;
  author: QaAuthor;
  place: QaPlace;
  createdAt: string;
}

/** GET /api/v1/qa/staff (mentor, admin) → { data: QaStaffInbox }, page /admin/qa */
export interface QaStaffInbox {
  /** open reports in every track: any mentor may hide posts anywhere (part 1) */
  reported: QaReportedPost[];
  /** oldest first, in the tracks the viewer looks after (admins: all tracks) */
  unanswered: QaUnansweredQuestion[];
  /** 'all' for admins, otherwise the titles of the viewer's tracks (may be empty) */
  scope: 'all' | string[];
}

/** "Người giúp đỡ": at least this many answers marked helpful. */
export const QA_HELPER_MIN = 1;

/**
 * GET /api/v1/members/:login/qa-helper → { data: QaHelperStats }. A count only, never
 * the answers themselves.
 */
export interface QaHelperStats {
  helpfulAnswers: number;
  helper: boolean;
}
