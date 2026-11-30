import type { ExerciseState, NextItem } from '@hub/shared';
import type { OutlineItem } from '../../catalog/catalog.reader';
import { vietnamDay } from '../activity';
import { isItemDone, nextItem, type ItemStatuses } from '../progress';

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

/** Whole Vietnam days from `from` to `to`. */
function vietnamDaysBetween(from: Date, to: Date): number {
  return Math.round(
    (Date.parse(`${vietnamDay(to)}T00:00:00Z`) - Date.parse(`${vietnamDay(from)}T00:00:00Z`)) /
      DAY_MS,
  );
}

/**
 * The tracks the member may be reminded about today, best first; empty when none.
 *
 * - The member is due when nothing happened for INACTIVE_DAYS anywhere: no lesson
 *   completed, no submission (`lastLearnedAt`, all tracks), and no new enrollment.
 * - A track is skipped when it was reminded less than REMIND_GAP_DAYS Vietnam days ago
 *   (counted in days, not hours: the run time moves by minutes from day to day, and a
 *   reminder sent at 19:05 must not block the one at 19:03 a week later), or got
 *   MAX_UNANSWERED reminders since the member last learned ("3 lần liên tiếp").
 * - Best first = the track they worked on most recently, so the bell talks about what
 *   they were really doing. The service sends at most one per day: the first track that
 *   still has something to do.
 */
export function reminderTracks(
  now: Date,
  lastLearnedAt: Date | null,
  enrollments: EnrollmentFacts[],
): string[] {
  const lastActive = latest([lastLearnedAt, ...enrollments.map((e) => e.enrolledAt)]);
  if (!lastActive || now.getTime() - lastActive.getTime() < INACTIVE_DAYS * DAY_MS) return [];

  return enrollments
    .filter((e) => {
      const lastReminder = latest(e.remindersSentAt);
      if (lastReminder && vietnamDaysBetween(lastReminder, now) < REMIND_GAP_DAYS) return false;
      const unanswered = e.remindersSentAt.filter((at) => at > lastActive).length;
      return unanswered < MAX_UNANSWERED;
    })
    .sort((a, b) => touchedAt(b).getTime() - touchedAt(a).getTime())
    .map((e) => e.trackId);
}

/** The first track of reminderTracks, or null. */
export function pickReminderTrack(
  now: Date,
  lastLearnedAt: Date | null,
  enrollments: EnrollmentFacts[],
): string | null {
  return reminderTracks(now, lastLearnedAt, enrollments)[0] ?? null;
}

function touchedAt(e: EnrollmentFacts): Date {
  return latest([e.lastActivityAt, e.enrolledAt])!;
}

/** The member waits for the automatic checks or a mentor: nothing for them to do. */
const WAITING_STATES: ReadonlySet<ExerciseState> = new Set(['testing', 'in_review']);

/**
 * The item the reminder links to: the "Tiếp tục học" item, leaving out exercises the
 * member already submitted and waits on. null when nothing is left that the member can
 * do now (everything done, waiting for review, or locked behind such an exercise), so a
 * member who finished their part is not told "bạn chưa học".
 */
export function reminderItem(items: OutlineItem[], statuses: ItemStatuses): NextItem | null {
  const open = items.filter(
    (item) =>
      item.kind === 'lesson' ||
      !WAITING_STATES.has(statuses.exercises.get(item.id) ?? 'not_started'),
  );
  const next = nextItem(open, statuses);
  if (next?.kind === 'exercise' && statuses.exercises.get(next.id) === 'locked') return null;
  return next;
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
