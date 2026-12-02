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
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { goalMessage, goalProgress, vacationOptions, weekRange } from './weekly-goal';

const FIELD = 'field min-h-11 w-20 bg-[var(--surface-subtle)] px-3 py-1.5 font-mono sm:min-h-8';

/** Ring radius in the 0–80 viewBox; the stroke draws `progress` of the circle. */
const RADIUS = 34;
const CIRCLE = 2 * Math.PI * RADIUS;

/**
 * Weekly goal (learning-hub#135), first widget on the dashboard: this week's ring, the
 * chain of weeks that met the goal, the goal form and the monthly "nghỉ phép" pass.
 * Not shown at all when the member hid achievements in /settings.
 */
export function WeeklyGoalCard({ goal }: { goal: WeeklyGoal }) {
  const { run, busy, problem } = useMutation();
  const [target, setTarget] = useState(goal.target ? String(goal.target) : '');
  const progress = goalProgress(goal);
  const met = progress >= 1;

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
    <section aria-labelledby="weekly-goal-heading" className="surface rounded-2xl p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="inline-grid size-10 shrink-0 place-items-center rounded-lg border border-brand-line bg-brand-soft text-brand"
          >
            <Icon name="goal" size="md" />
          </span>
          <div>
            <h2 id="weekly-goal-heading" className="text-base font-semibold">
              Mục tiêu tuần
            </h2>
            <p className="muted font-mono text-xs">{weekRange(goal.weekStart)}</p>
          </div>
        </div>
        <Link
          href="/settings"
          className="inline-flex min-h-11 shrink-0 items-center text-sm text-[var(--muted)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-brand hover:decoration-brand sm:min-h-7 sm:text-xs"
        >
          Ẩn trong Cài đặt
        </Link>
      </div>

      <div className="mt-4 flex items-center gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
        <div className="flex shrink-0 flex-col items-center">
          <svg viewBox="0 0 80 80" className="size-20" aria-hidden>
            <circle cx="40" cy="40" r={RADIUS} fill="none" strokeWidth="7" stroke="var(--border)" />
            <circle
              cx="40"
              cy="40"
              r={RADIUS}
              fill="none"
              strokeWidth="7"
              strokeLinecap="round"
              className={met ? 'stroke-success-solid' : 'stroke-brand-solid'}
              strokeDasharray={CIRCLE}
              strokeDashoffset={CIRCLE * (1 - progress)}
              transform="rotate(-90 40 40)"
            />
            <text
              x="40"
              y="45"
              textAnchor="middle"
              className="fill-current font-mono text-sm font-bold"
            >
              {goal.target ? `${goal.done}/${goal.target}` : goal.done}
            </text>
          </svg>
          <span className="muted mt-1 text-xs font-medium">
            {goal.target ? 'bài / mục tiêu' : 'bài tuần này'}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-sm leading-snug font-semibold">
            <span
              className={`font-mono text-2xl tabular-nums ${met ? 'text-success' : 'text-brand'}`}
            >
              {goal.chain}
            </span>{' '}
            tuần liên tiếp
          </p>
          <p className="muted mt-0.5 text-xs leading-relaxed">{goalMessage(goal)}</p>
        </div>
      </div>
      <p className="sr-only">
        Tuần này đã xong {goal.done} bài học và bài tập
        {goal.target ? ` trên mục tiêu ${goal.target}` : ''}.
      </p>

      <form onSubmit={save} className="mt-4 flex flex-wrap items-center gap-2">
        <label htmlFor="weekly-goal-target" className="muted text-xs font-medium">
          Bài / tuần
        </label>
        <input
          id="weekly-goal-target"
          type="number"
          min={WEEKLY_GOAL_MIN}
          max={WEEKLY_GOAL_MAX}
          required
          placeholder={String(WEEKLY_GOAL_SUGGESTED)}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className={FIELD}
        />
        <Button type="submit" variant="secondary" size="sm" disabled={busy}>
          {goal.target ? 'Đổi mục tiêu' : 'Đặt mục tiêu'}
        </Button>
      </form>

      <div className="mt-4 border-t border-[var(--border)] pt-3">
        <h3 className="text-xs font-semibold">Nghỉ phép</h3>
        <p className="muted mt-1 text-xs leading-relaxed">
          Mỗi tháng có 1 tuần nghỉ phép: tuần đó không cần đạt mục tiêu mà chuỗi vẫn giữ.
        </p>
        {upcoming.map((week) => (
          <p key={week} className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            Đã xin nghỉ tuần {weekRange(week)}.
            <button
              type="button"
              disabled={busy}
              onClick={() => cancelVacation(week)}
              className="font-medium text-brand hover:underline disabled:opacity-60"
            >
              Hủy
            </button>
          </p>
        ))}
        {goal.autoVacations.map((week) => (
          <p key={week} className="mt-2 text-xs">
            Tuần {weekRange(week)} chưa đạt mục tiêu nên hệ thống đã tự dùng lượt nghỉ phép của
            tháng để giữ chuỗi.
          </p>
        ))}
        {options.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {options.map((option) => (
              <Button
                key={option.week}
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => takeVacation(option.week)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        )}
      </div>

      <ProblemAlert problem={problem} />
    </section>
  );
}
