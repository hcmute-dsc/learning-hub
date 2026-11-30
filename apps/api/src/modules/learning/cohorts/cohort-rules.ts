import type {
  CohortMilestoneInput,
  CohortStanding,
  CohortWeek,
  UpdateCohortInput,
} from '@hub/shared';
import { DomainError } from '../../../common/errors';

/**
 * Rules of the đợt học (learning-hub#134). Pure functions, tested in cohort-rules.spec.ts.
 * Days are "YYYY-MM-DD" Vietnam calendar days (reports/period.ts vietnamDay gives today).
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days since 1970-01-01, or NaN for a day that does not exist (2026-02-30). */
function dayNumber(day: string): number {
  const ms = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== day) return NaN;
  return ms / DAY_MS;
}

/** Day number of the Monday of that day's week (1970-01-01 was a Thursday). */
function mondayNumber(day: string): number {
  const n = dayNumber(day);
  return n - ((n + 3) % 7);
}

/** "Tuần X/Y": calendar weeks from Monday, the week of `startsOn` is week 1. */
export function cohortWeek(startsOn: string, endsOn: string, today: string): CohortWeek {
  const first = mondayNumber(startsOn);
  const weeks = (mondayNumber(endsOn) - first) / 7 + 1;
  if (today < startsOn) return { phase: 'upcoming', week: 0, weeks };
  if (today > endsOn) return { phase: 'ended', week: weeks, weeks };
  return { phase: 'running', week: (mondayNumber(today) - first) / 7 + 1, weeks };
}

/** Counts of one chapter's active items for one member. */
export interface ChapterCounts {
  exercises: { done: number; total: number };
  lessons: { done: number; total: number };
}

/**
 * A chapter is reached when all its active exercises are completed. Marking a lesson read
 * is optional, so lessons count only in a chapter without exercises. An empty chapter
 * asks nothing of anyone and counts as reached.
 */
export function chapterDone(c: ChapterCounts): boolean {
  if (c.exercises.total > 0) return c.exercises.done >= c.exercises.total;
  return c.lessons.done >= c.lessons.total;
}

/**
 * The viewer against the milestones. A milestone is late once its due day is over. Any late
 * one makes the viewer "Chậm N mốc"; otherwise reaching a milestone before its due day is
 * "Đi trước"; else "Đúng hạn".
 */
export function cohortStanding(
  milestones: { dueOn: string; done: boolean }[],
  today: string,
): CohortStanding {
  const late = milestones.filter((m) => m.dueOn < today && !m.done).length;
  if (late > 0) return { kind: 'behind', milestones: late };
  if (milestones.some((m) => m.dueOn >= today && m.done)) return { kind: 'ahead' };
  return { kind: 'on_time' };
}

/** The first milestone (in order) due today or later. */
export function nextMilestone<T extends { dueOn: string }>(
  milestones: T[],
  today: string,
): T | null {
  return milestones.find((m) => m.dueOn >= today) ?? null;
}

export function percentOf(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

/** Members join an existing cohort of the track until its last day (Vietnam time). */
export function assertJoinable(cohort: { endsOn: string } | null, today: string): void {
  if (!cohort) throw DomainError.notFound('Cohort');
  if (cohort.endsOn < today) throw DomainError.conflict('Đợt học này đã kết thúc.');
}

/**
 * Checks what the admin form sends: real days, the end not before the start, every
 * milestone a different chapter of this track, due inside the cohort.
 */
export function assertValidCohort(input: UpdateCohortInput, trackModuleIds: Set<string>): void {
  const errors: { path: string; message: string }[] = [];
  const start = dayNumber(input.startsOn);
  const end = dayNumber(input.endsOn);
  if (Number.isNaN(start)) errors.push({ path: 'startsOn', message: 'Ngày không hợp lệ' });
  if (Number.isNaN(end)) errors.push({ path: 'endsOn', message: 'Ngày không hợp lệ' });
  if (end < start) errors.push({ path: 'endsOn', message: 'Ngày kết thúc trước ngày bắt đầu' });
  const seen = new Set<string>();
  input.milestones.forEach((m: CohortMilestoneInput, i) => {
    const path = `milestones.${i}`;
    if (!trackModuleIds.has(m.moduleId)) {
      errors.push({ path: `${path}.moduleId`, message: 'Chương không thuộc track này' });
    } else if (seen.has(m.moduleId)) {
      errors.push({ path: `${path}.moduleId`, message: 'Chương này đã là một mốc khác' });
    }
    seen.add(m.moduleId);
    const due = dayNumber(m.dueOn);
    if (Number.isNaN(due) || due < start || due > end) {
      errors.push({ path: `${path}.dueOn`, message: 'Hạn phải nằm trong thời gian của đợt' });
    }
  });
  if (errors.length) {
    throw new DomainError('VALIDATION_FAILED', 422, 'Thông tin đợt học chưa hợp lệ', errors);
  }
}
