import type { WeeklyGoal } from '@hub/shared';

/**
 * Text and numbers for the weekly goal card (learning-hub#135). Pure, tested in
 * weekly-goal.test.ts. Weeks are Vietnam weeks named by their Monday ("YYYY-MM-DD").
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function dayMonth(day: string, plusDays = 0): string {
  const date = new Date(Date.parse(`${day}T00:00:00Z`) + plusDays * DAY_MS);
  return `${date.getUTCDate()}/${date.getUTCMonth() + 1}`;
}

/** "30/11 – 6/12": Monday to Sunday of the week. */
export function weekRange(weekStart: string): string {
  return `${dayMonth(weekStart)} – ${dayMonth(weekStart, 6)}`;
}

/** Share of the goal done this week, 0 to 1 (never more, even past the goal). */
export function goalProgress(goal: Pick<WeeklyGoal, 'target' | 'done'>): number {
  if (!goal.target) return 0;
  return Math.min(goal.done / goal.target, 1);
}

/** One short line under the ring: encouraging, never scolding. */
export function goalMessage(goal: Pick<WeeklyGoal, 'target' | 'done' | 'onVacation'>): string {
  if (goal.onVacation) return 'Tuần này bạn nghỉ phép, chuỗi tuần vẫn được giữ.';
  if (!goal.target) return 'Đặt mục tiêu cho tuần này để bắt đầu chuỗi tuần.';
  const left = goal.target - goal.done;
  if (left <= 0) return 'Đã đạt mục tiêu tuần này. Tuyệt vời!';
  return `Còn ${left} bài nữa là đạt mục tiêu tuần này.`;
}

/** "Nghỉ phép" buttons: which weeks can still use this month's pass. */
export function vacationOptions(
  goal: Pick<WeeklyGoal, 'weekStart' | 'canTakeVacation'>,
): { week: 'current' | 'next'; label: string }[] {
  const options: { week: 'current' | 'next'; label: string }[] = [];
  if (goal.canTakeVacation.current) {
    options.push({ week: 'current', label: `Nghỉ tuần này (${weekRange(goal.weekStart)})` });
  }
  if (goal.canTakeVacation.next) {
    const next = new Date(Date.parse(`${goal.weekStart}T00:00:00Z`) + 7 * DAY_MS)
      .toISOString()
      .slice(0, 10);
    options.push({ week: 'next', label: `Nghỉ tuần sau (${weekRange(next)})` });
  }
  return options;
}
