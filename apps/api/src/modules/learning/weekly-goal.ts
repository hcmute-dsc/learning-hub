import { vietnamDay } from './activity';

/**
 * Weekly goal rules (PRD F12, learning-hub#135). Pure functions, tested in
 * weekly-goal.spec.ts. A week is a Vietnam week: Monday 00:00 to Sunday 23:59 (UTC+7),
 * named by its Monday as "YYYY-MM-DD".
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** A goal the member set: it applies from the week it was set in until the next change. */
export interface GoalChange {
  weekStart: string;
  target: number;
}

/** Monday ("YYYY-MM-DD") of the Vietnam week that contains this moment. */
export function weekStartOf(at: Date): string {
  const day = vietnamDay(at);
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return addWeekDays(day, -weekday);
}

/** The Monday `weeks` weeks after (or before, when negative) this one. */
export function addWeeks(weekStart: string, weeks: number): string {
  return addWeekDays(weekStart, weeks * 7);
}

function addWeekDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Number of completed lessons and exercises per week (key: Monday). */
export function countByWeek(moments: Date[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const at of moments) {
    const week = weekStartOf(at);
    counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  return counts;
}

/**
 * The goal that applied in a week: the latest change made in that week or before. null
 * when the member had no goal yet. Changing the goal never rewrites past weeks.
 */
export function goalForWeek(goals: GoalChange[], weekStart: string): number | null {
  let goal: GoalChange | null = null;
  for (const change of goals) {
    if (change.weekStart > weekStart) continue;
    if (!goal || change.weekStart > goal.weekStart) goal = change;
  }
  return goal ? goal.target : null;
}

/**
 * Weeks in a row that met the goal, counted back from this week, and the vacation passes
 * the system used on its own to keep that chain.
 * - This week counts once it is met; until then it is still open and breaks nothing.
 * - A past week that missed its goal is skipped (neither breaks nor adds) when it is a
 *   vacation week the member took, or when its month's pass is still unused and a met
 *   week lies further back: then the system uses that pass for it ("hệ thống tự dùng").
 *   Otherwise it breaks the chain.
 * - A met week counts even if it was also a vacation week.
 * - Weeks before the first goal end the chain.
 */
export function weeklyChain(input: {
  counts: Map<string, number>;
  goals: GoalChange[];
  vacations: Set<string>;
  currentWeek: string;
}): { chain: number; autoVacations: string[] } {
  const { counts, goals, vacations, currentWeek } = input;
  const autoVacations: string[] = [];
  if (!goals.length) return { chain: 0, autoVacations };
  const firstWeek = goals.map((g) => g.weekStart).sort()[0];
  const met = (week: string) => {
    const goal = goalForWeek(goals, week);
    return goal !== null && (counts.get(week) ?? 0) >= goal;
  };

  let chain = met(currentWeek) ? 1 : 0;
  // A pass is spent only when it bridges to a met week further back, never on a dead chain.
  let pending: string[] = [];
  for (let week = addWeeks(currentWeek, -1); week >= firstWeek; week = addWeeks(week, -1)) {
    if (met(week)) {
      chain += 1;
      autoVacations.push(...pending);
      pending = [];
    } else if (vacations.has(week)) continue;
    else if (canTakeVacation(week, [...vacations, ...autoVacations, ...pending]))
      pending.push(week);
    else break;
  }
  return { chain, autoVacations };
}

/** The calendar month ("YYYY-MM") whose vacation pass a week uses: the month of its Monday. */
export function vacationMonth(weekStart: string): string {
  return weekStart.slice(0, 7);
}

/** One vacation pass per calendar month: the week is free and its month's pass is unused. */
export function canTakeVacation(weekStart: string, vacations: Iterable<string>): boolean {
  const month = vacationMonth(weekStart);
  for (const taken of vacations) {
    if (taken === weekStart || vacationMonth(taken) === month) return false;
  }
  return true;
}

/** A vacation can be cancelled only before its week starts (it gives the pass back). */
export function canCancelVacation(weekStart: string, currentWeek: string): boolean {
  return weekStart > currentWeek;
}
