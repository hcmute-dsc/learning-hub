import type { QaPost } from '@hub/shared';

/**
 * Domain events of "Hỏi đáp" (learning-hub#139). The inbox listener rings the asker's bell
 * for a new answer; the audit listener records hide and show-again by staff, reports and
 * how staff closed them. No post text
 * in them (an answer can hold an exercise's solution): only ids, titles and links.
 */
export const QaEvents = {
  AnswerPosted: 'qa.answer_posted',
  Moderated: 'qa.moderated',
  Reported: 'qa.reported',
  ReportsResolved: 'qa.reports_resolved',
} as const;

/** A member reported a post. The reason stays in qa_reports (it is member text). */
export interface QaReportedEvent {
  actorId: string;
  reportId: string;
  post: QaPost;
  postId: string;
  questionId: string;
  trackSlug: string;
  withReason: boolean;
}

/** Staff closed a post's open reports: by hiding the post, or by keeping it ("dismissed"). */
export interface QaReportsResolvedEvent {
  actorId: string;
  post: QaPost;
  postId: string;
  questionId: string;
  trackSlug: string;
  outcome: 'hidden' | 'dismissed';
  /** how many open reports this closed */
  reports: number;
}

export interface QaAnswerPostedEvent {
  answerId: string;
  questionId: string;
  askerId: string;
  answererId: string;
  answererLogin: string;
  /** true when the asker should hear about it (notifiesAsker) */
  notifyAsker: boolean;
  /** lesson or exercise title, for the bell */
  targetTitle: string;
  /** path inside the web app, to the question */
  link: string;
}

/** A mentor or admin hid a question or an answer, or showed it again. */
export interface QaModeratedEvent {
  actorId: string;
  entity: 'question' | 'answer';
  entityId: string;
  /** the question, also for an answer */
  questionId: string;
  authorId: string;
  hidden: boolean;
  trackSlug: string;
}
