import type { NextItem } from '@hub/shared';
import type { OutlineItem } from '../../catalog/catalog.reader';
import { vietnamDay } from '../activity';
import { isItemDone, type ItemStatuses } from '../progress';

/**
 * Study reminders (learning-hub#136, PRD F13): who gets reminded today and about which
 * track. Pure functions; StudyRemindersService loads the facts and sends.
 */

/** No lesson completed and nothing submitted for this many days → the member is due. */
export const INACTIVE_DAYS = 5;
/** At most one reminder per track in this many days. */
export const REMIND_GAP_DAYS = 7;
/** After this many reminders in a row with no learning in between, stop for that track. */
export const MAX_UNANSWERED = 3;
/** The job runs once a day from this Vietnam hour: evening, when students study. */
export const RUN_HOUR_VN = 19;

const DAY_MS = 24 * 60 * 60 * 1000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** The Vietnam day to run for, or null when it is before RUN_HOUR_VN or today already ran. */
export function runDay(now: Date, lastRunDay: string | null): string | null {
  const hour = new Date(now.getTime() + VIETNAM_OFFSET_MS).getUTCHours();
  if (hour < RUN_HOUR_VN) return null;
  const today = vietnamDay(now);
  return today === lastRunDay ? null : today;
}

/** One active (not completed, not dropped) enrollment of the member. */
export interface EnrollmentFacts {
  trackId: string;
  enrolledAt: Date;
  /** last lesson completed or submission in this track; null when none */
  lastActivityAt: Date | null;
  /** when each reminder for this track was sent, any order */
  remindersSentAt: Date[];
}

function latest(dates: (Date | null)[]): Date | null {
  let best: Date | null = null;
  for (const d of dates) if (d && (!best || d > best)) best = d;
  return best;
}

/**
 * The track to remind the member about today, or null.
 *
 * - The member is due when nothing happened for INACTIVE_DAYS anywhere: no lesson
 *   completed, no submission (`lastLearnedAt`, all tracks), and no new enrollment.
 * - A track is skipped when it was reminded less than REMIND_GAP_DAYS ago, or got
 *   MAX_UNANSWERED reminders since the member last learned ("3 lần liên tiếp").
 * - One reminder per member per day: the track they worked on most recently, so the
 *   bell talks about what they were really doing.
 */
export function pickReminderTrack(
  now: Date,
  lastLearnedAt: Date | null,
  enrollments: EnrollmentFacts[],
): string | null {
  const lastActive = latest([lastLearnedAt, ...enrollments.map((e) => e.enrolledAt)]);
  if (!lastActive || now.getTime() - lastActive.getTime() < INACTIVE_DAYS * DAY_MS) return null;

  let best: EnrollmentFacts | null = null;
  for (const e of enrollments) {
    const lastReminder = latest(e.remindersSentAt);
    if (lastReminder && now.getTime() - lastReminder.getTime() < REMIND_GAP_DAYS * DAY_MS) {
      continue;
    }
    const unanswered = e.remindersSentAt.filter((at) => at > lastActive).length;
    if (unanswered >= MAX_UNANSWERED) continue;
    if (!best || touchedAt(e) > touchedAt(best)) best = e;
  }
  return best?.trackId ?? null;
}

function touchedAt(e: EnrollmentFacts): Date {
  return latest([e.lastActivityAt, e.enrolledAt])!;
}

/**
 * Items left in the chapter (module) of `next`, `next` included: the "còn N bài là xong
 * chương" of the reminder. 0 when `next` is not in the outline.
 */
export function leftInChapter(
  items: OutlineItem[],
  statuses: ItemStatuses,
  next: NextItem,
): number {
  const moduleSlug = items.find((item) => item.id === next.id)?.moduleSlug;
  if (moduleSlug === undefined) return 0;
  let left = 0;
  for (const item of items) {
    if (item.moduleSlug === moduleSlug && !isItemDone(item, statuses)) left++;
  }
  return left;
}
