/**
 * Domain events of "Hỏi đáp" (learning-hub#139). The inbox listener rings the asker's bell
 * for a new answer; the audit listener records hide and show-again by staff. No post text
 * in them (an answer can hold an exercise's solution): only ids, titles and links.
 */
export const QaEvents = {
  AnswerPosted: 'qa.answer_posted',
  Moderated: 'qa.moderated',
} as const;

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
