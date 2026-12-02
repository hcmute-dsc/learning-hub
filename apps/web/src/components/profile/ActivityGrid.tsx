import type { ActivityDay } from '@hub/shared';
import { activeDayEntries, activityLevel, formatDay, toWeeks } from './profile';

/**
 * Shades from "nothing" to "a lot" (#283). Empty squares use `--input-border` so they meet
 * WCAG 1.4.11 (>= 3:1) against `--surface` in both light and dark themes.
 */
const LEVEL_CLASS = [
  'bg-[var(--surface-subtle)] border border-[var(--input-border)]',
  'bg-brand-500/25',
  'bg-brand-500/50',
  'bg-brand-500/80',
  'bg-brand-solid',
] as const;

const WEEKDAYS = ['T2', '', 'T4', '', 'T6', '', ''];

/**
 * GitHub-style grid: one column per week (Monday on top), one square per day (#283).
 * Keyboard, touch and screen-reader users get the exact same data in the "Xem theo ngày" list.
 */
export function ActivityGrid({ days }: { days: ActivityDay[] }) {
  const weeks = toWeeks(days);
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const activeDays = activeDayEntries(days);
  return (
    <figure>
      <div className="overflow-x-auto pb-1">
        <div className="flex w-max gap-[3px]" aria-hidden="true">
          <div className="muted mr-1 grid grid-rows-7 gap-[3px] text-[10px] leading-3">
            {WEEKDAYS.map((label, i) => (
              <span key={i} className="h-3">
                {label}
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div key={week[0].date} className="grid grid-rows-7 gap-[3px]">
              {week.map((day, i) => (
                <span
                  key={day.date}
                  title={`${formatDay(day.date)}: ${day.count} hoạt động`}
                  className={`motion-pop size-3 rounded-[3px] ${LEVEL_CLASS[activityLevel(day.count)]}`}
                  style={{ animationDelay: `${Math.min(i * 20, 120)}ms` }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <figcaption className="muted mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>
          {total} hoạt động trong {activeDays.length} ngày ({weeks.length} tuần gần đây)
        </span>
        <span className="flex items-center gap-1" aria-hidden="true">
          Ít
          {LEVEL_CLASS.map((cls) => (
            <span key={cls} className={`size-3 rounded-[3px] ${cls}`} />
          ))}
          Nhiều
        </span>
      </figcaption>
      {activeDays.length > 0 ? (
        <details className="mt-3 text-xs">
          <summary className="muted cursor-pointer font-medium hover:text-[var(--text)]">
            Xem theo ngày ({activeDays.length} ngày có hoạt động)
          </summary>
          <ul className="mt-2 grid max-h-48 gap-x-6 gap-y-1 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
            {activeDays.map((entry) => (
              <li key={entry.date} className="flex items-center justify-between gap-2">
                <time dateTime={entry.date} className="muted tabular-nums">
                  {entry.label}
                </time>
                <span className="font-medium tabular-nums">{entry.count} hoạt động</span>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="sr-only">Chưa có ngày nào có hoạt động trong {weeks.length} tuần gần đây.</p>
      )}
    </figure>
  );
}
