import { z } from 'zod';

/**
 * Weekly goal (PRD F12, learning-hub#135): the member picks how many lessons and
 * exercises to finish each Vietnam week (Monday 00:00 → Sunday 23:59, UTC+7), sees this
 * week's progress and how many weeks in a row met the goal. One "nghỉ phép" (vacation)
 * week per calendar month keeps the chain alive through exam weeks.
 * Hidden with the rest of the achievements when `Me.showAchievements` is false.
 */

export const WEEKLY_GOAL_MIN = 1;
export const WEEKLY_GOAL_MAX = 20;
/** Offered when the member has never set a goal. */
export const WEEKLY_GOAL_SUGGESTED = 3;

/** PUT /api/v1/me/weekly-goal → { data: WeeklyGoal } */
export const weeklyGoalUpdateSchema = z
  .object({ target: z.number().int().min(WEEKLY_GOAL_MIN).max(WEEKLY_GOAL_MAX) })
  .strict();
export type WeeklyGoalUpdateInput = z.infer<typeof weeklyGoalUpdateSchema>;

/** Which week a vacation pass is for: only this week or the next one. */
export const VACATION_WEEKS = ['current', 'next'] as const;
export type VacationWeek = (typeof VACATION_WEEKS)[number];

/** POST /api/v1/me/weekly-goal/vacation → { data: WeeklyGoal } */
export const vacationRequestSchema = z.object({ week: z.enum(VACATION_WEEKS) }).strict();
export type VacationRequestInput = z.infer<typeof vacationRequestSchema>;

/** "YYYY-MM-DD", the Monday a Vietnam week starts on. */
export const WEEK_START_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * GET /api/v1/me/weekly-goal → { data: WeeklyGoal | null }. null means the member hid
 * achievements in /settings.
 */
export interface WeeklyGoal {
  /** the member's goal for this week; null until they set one */
  target: number | null;
  /** Monday of this week, YYYY-MM-DD (Vietnam) */
  weekStart: string;
  /** lessons + exercises completed this week (each counted once, the first time) */
  done: number;
  /** this week is a vacation week */
  onVacation: boolean;
  /** weeks in a row that met the goal; vacation weeks do not break it and do not add */
  chain: number;
  /** vacation weeks from this week on (Mondays), so the web can show and cancel them */
  vacations: string[];
  /**
   * missed weeks of this month or the next whose pass the system used on its own to keep
   * the chain (Mondays): the member did not take a vacation, so the web says why the
   * button is gone
   */
  autoVacations: string[];
  /** whether the monthly pass can still be used for this week / the next week */
  canTakeVacation: Record<VacationWeek, boolean>;
}
