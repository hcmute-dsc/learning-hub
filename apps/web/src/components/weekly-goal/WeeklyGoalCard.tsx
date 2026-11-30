'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import {
  WEEKLY_GOAL_MAX,
  WEEKLY_GOAL_MIN,
  WEEKLY_GOAL_SUGGESTED,
  type VacationWeek,
  type WeeklyGoal,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { goalMessage, goalProgress, vacationOptions, weekRange } from './weekly-goal';

const FIELD = 'w-20 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-sm';
const SMALL_BUTTON =
  'rounded-md border border-[var(--border)] px-3 py-1.5 text-sm hover:border-brand-500 disabled:opacity-60';

/** Ring radius in the 0–40 viewBox; the stroke draws `progress` of the circle. */
const RADIUS = 34;
const CIRCLE = 2 * Math.PI * RADIUS;

/**
 * Weekly goal (learning-hub#135), first card on the dashboard: this week's ring, the
 * chain of weeks that met the goal, the goal form and the monthly "nghỉ phép" pass.
 * Not shown at all when the member hid achievements in /settings.
 */
export function WeeklyGoalCard({ goal }: { goal: WeeklyGoal }) {
  const { run, busy, problem } = useMutation();
  const [target, setTarget] = useState(String(goal.target ?? WEEKLY_GOAL_SUGGESTED));
  const progress = goalProgress(goal);

  function save(event: FormEvent) {
    event.preventDefault();
    void run(() => sendJson<WeeklyGoal>('/me/weekly-goal', 'PUT', { target: Number(target) }));
  }

  function takeVacation(week: VacationWeek) {
    void run(() => sendJson<WeeklyGoal>('/me/weekly-goal/vacation', 'POST', { week }));
  }

  function cancelVacation(weekStart: string) {
    void run(() => sendJson<WeeklyGoal>(`/me/weekly-goal/vacation/${weekStart}`, 'DELETE'));
  }

  const upcoming = goal.vacations.filter((week) => week > goal.weekStart);
  const options = vacationOptions(goal);

  return (
    <section aria-labelledby="weekly-goal-heading" className="surface rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="weekly-goal-heading" className="text-xl font-bold">
          Mục tiêu tuần
        </h2>
        <p className="muted text-xs">{weekRange(goal.weekStart)}</p>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <svg viewBox="0 0 80 80" className="size-20 shrink-0" aria-hidden>
          <circle cx="40" cy="40" r={RADIUS} fill="none" strokeWidth="8" stroke="var(--border)" />
          <circle
            cx="40"
            cy="40"
            r={RADIUS}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className="stroke-brand-600"
            strokeDasharray={CIRCLE}
            strokeDashoffset={CIRCLE * (1 - progress)}
            transform="rotate(-90 40 40)"
          />
          <text x="40" y="45" textAnchor="middle" className="fill-current text-sm font-bold">
            {goal.target ? `${goal.done}/${goal.target}` : goal.done}
          </text>
        </svg>
        <div>
          <p className="font-semibold">
            <span className="text-2xl tabular-nums">{goal.chain}</span> tuần liên tiếp đạt mục tiêu
          </p>
          <p className="muted text-xs">{goalMessage(goal)}</p>
        </div>
      </div>
      <p className="sr-only">
        Tuần này đã xong {goal.done} bài học và bài tập
        {goal.target ? ` trên mục tiêu ${goal.target}` : ''}.
      </p>

      <form onSubmit={save} className="mt-4 flex flex-wrap items-center gap-2">
        <label htmlFor="weekly-goal-target" className="text-sm">
          Số bài mỗi tuần
        </label>
        <input
          id="weekly-goal-target"
          type="number"
          min={WEEKLY_GOAL_MIN}
          max={WEEKLY_GOAL_MAX}
          required
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className={FIELD}
        />
        <button type="submit" disabled={busy} className={SMALL_BUTTON}>
          {goal.target ? 'Đổi mục tiêu' : 'Đặt mục tiêu'}
        </button>
      </form>

      <div className="mt-4">
        <h3 className="text-sm font-semibold">Nghỉ phép</h3>
        <p className="muted text-xs">
          Mỗi tháng có 1 tuần nghỉ phép: tuần đó không cần đạt mục tiêu mà chuỗi vẫn giữ.
        </p>
        {upcoming.map((week) => (
          <p key={week} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            Đã xin nghỉ tuần {weekRange(week)}.
            <button
              type="button"
              disabled={busy}
              onClick={() => cancelVacation(week)}
              className="text-xs text-brand-600 hover:underline disabled:opacity-60"
            >
              Huỷ
            </button>
          </p>
        ))}
        {goal.autoVacations.map((week) => (
          <p key={week} className="mt-2 text-sm">
            Tuần {weekRange(week)} chưa đạt mục tiêu nên hệ thống đã tự dùng lượt nghỉ phép của
            tháng để giữ chuỗi.
          </p>
        ))}
        {options.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {options.map((option) => (
              <button
                key={option.week}
                type="button"
                disabled={busy}
                onClick={() => takeVacation(option.week)}
                className={SMALL_BUTTON}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <ProblemAlert problem={problem} />
      <Link href="/settings" className="muted mt-3 inline-block text-xs hover:underline">
        Ẩn trong cài đặt
      </Link>
    </section>
  );
}
