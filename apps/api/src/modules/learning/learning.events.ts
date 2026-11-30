/** Domain events published by the learning module (BACKEND-DESIGN §2 learning, §5). */
export const LearningEvents = {
  /** a member enrolled in a track for the first time */
  Enrolled: 'learning.enrolled',
  /** a member marked a lesson as completed */
  LessonCompleted: 'learning.lesson_completed',
  /** every item of a track is done; stored once, so certificates and stats can use it */
  TrackCompleted: 'learning.track_completed',
  /** a member earned a badge (F12); emitted once per member and badge */
  BadgeAwarded: 'learning.badge_awarded',
  /** the daily job chose to remind a member who stopped learning (learning-hub#136) */
  StudyReminderDue: 'learning.study_reminder_due',
} as const;

/**
 * Everything the bell text needs is carried, so the notifications module reads nothing
 * from learning (learning-hub#136).
 */
export interface StudyReminderDueEvent {
  userId: string;
  trackSlug: string;
  trackTitle: string;
  next: { kind: 'lesson' | 'exercise'; id: string; title: string };
  /** items left in the chapter of `next`, `next` included */
  leftInChapter: number;
  /** the member's active mentor in this track, if any */
  mentor: { login: string; name: string } | null;
}

export interface EnrolledEvent {
  enrollmentId: string;
  userId: string;
  trackId: string;
}

export interface LessonCompletedEvent {
  userId: string;
  lessonId: string;
  trackId: string;
}

export interface TrackCompletedEvent {
  enrollmentId: string;
  userId: string;
  trackId: string;
  completedAt: string;
}

export interface BadgeAwardedEvent {
  userId: string;
  /** a BadgeCode from packages/shared achievements.ts */
  badge: string;
  awardedAt: string;
}
