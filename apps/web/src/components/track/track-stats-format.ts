import { REPORT_NO_COHORT, trackStatsCohortSchema } from '@hub/shared';
import { cohortLabel } from '@/components/admin/report-format';

/** Pure helpers for the track statistics page (learning-hub#118), tested in track-stats-format.test.ts. */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Width of a bar, 0–100, against the largest value; 0 when everything is 0. */
export function barPercent(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.min(100, Math.round((value / max) * 100));
}

/** value / whole as "33%"; "0%" when whole is 0. */
export function shareText(value: number, whole: number): string {
  return `${whole === 0 ? 0 : Math.round((value / whole) * 100)}%`;
}

/** "23/11" from "2026-11-23" (the Monday of a week in the weekly chart). */
export function weekLabel(weekStart: string): string {
  const [, m, d] = weekStart.split('-');
  return `${d}/${m}`;
}

/** How long a submission has waited: "5 giờ" under two days, else "3 ngày". */
export function waitingText(hours: number): string {
  if (hours < 1) return 'dưới 1 giờ';
  if (hours < 48) return `${Math.floor(hours)} giờ`;
  return `${Math.floor(hours / 24)} ngày`;
}

/** "12 ngày trước", or "Chưa hoạt động" for a learner who never marked a lesson nor submitted. */
export function lastActiveText(iso: string | null, now: Date): string {
  if (!iso) return 'Chưa hoạt động';
  const days = Math.floor((now.getTime() - Date.parse(iso)) / DAY_MS);
  return days <= 0 ? 'Hôm nay' : `${days} ngày trước`;
}

/** The progress report for the same track, days and cohort, where the totals come from. */
export function adminReportsHref(
  trackSlug: string,
  period: { from: string; to: string },
  cohort: string | null = null,
): string {
  const params = new URLSearchParams({ track: trackSlug, from: period.from, to: period.to });
  if (cohort) params.set('cohort', cohort);
  return `/admin/reports?${params.toString()}`;
}

/** A member's public profile. */
export function profileHref(githubLogin: string): string {
  return `/u/${encodeURIComponent(githubLogin)}`;
}

// ---- learning-hub#126: period, comparison, chart scales, where learners stop ----

/**
 * The stats page for another period (`?days=`), keeping the cohort (`?cohort=`, #152); the
 * default period and "every cohort" keep a clean URL.
 */
export function statsHref(
  trackSlug: string,
  days: number,
  defaultDays: number,
  cohort: string | null = null,
): string {
  const base = `/tracks/${encodeURIComponent(trackSlug)}/stats`;
  const params = new URLSearchParams();
  if (days !== defaultDays) params.set('days', String(days));
  if (cohort) params.set('cohort', cohort);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

// ---- learning-hub#152: cohort filter ----

/**
 * `?cohort=` of the page URL when the API accepts it (a cohort code or "-"); anything else
 * means every cohort, so a hand-edited link shows all learners instead of an error page.
 */
export function statsCohort(raw: string | string[] | undefined): string | null {
  const parsed = trackStatsCohortSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * Options of the "Đợt học" menu after "Tất cả": the track's cohorts by title, then the
 * learners without a cohort (named like /admin/reports). A picked code that is not one of
 * the track's cohorts stays in the menu, so the menu shows what the numbers are for.
 */
export function statsCohortOptions(
  cohorts: { code: string; title: string }[],
  picked: string | null,
): { value: string; label: string }[] {
  const options = cohorts.map((c) => ({ value: c.code, label: c.title }));
  if (picked && picked !== REPORT_NO_COHORT && !cohorts.some((c) => c.code === picked)) {
    options.push({ value: picked, label: picked });
  }
  options.push({ value: REPORT_NO_COHORT, label: cohortLabel(null) });
  return options;
}

/** The picked cohort in a sentence: its title, its code when unknown, or "Chưa gắn đợt". */
export function statsCohortName(
  cohorts: { code: string; title: string }[],
  picked: string,
): string {
  if (picked === REPORT_NO_COHORT) return cohortLabel(null);
  return cohorts.find((c) => c.code === picked)?.title ?? picked;
}

/**
 * How a number moved against the previous period, and whether that is good news; or which
 * side has no number (no review in that period), so the text can say which.
 */
export type Change =
  | { diff: number; tone: 'good' | 'bad' | 'same' }
  | { diff: null; missing: 'current' | 'previous' | 'both' };

/** current − previous, rounded to one decimal (hours). `higherIsBetter` false for waiting times. */
export function change(
  current: number | null,
  previous: number | null,
  higherIsBetter = true,
): Change {
  if (current === null || previous === null) {
    const missing = current !== null ? 'previous' : previous !== null ? 'current' : 'both';
    return { diff: null, missing };
  }
  const diff = Math.round((current - previous) * 10) / 10;
  if (diff === 0) return { diff, tone: 'same' };
  return { diff, tone: diff > 0 === higherIsBetter ? 'good' : 'bad' };
}

/**
 * "+3 so với kỳ trước", "−1,5 giờ so với kỳ trước", "Bằng kỳ trước"; with one side missing,
 * "Kỳ này chưa có review" (`what` names what is missing, "số liệu" by default).
 */
export function changeText(c: Change, unit = '', what = 'số liệu'): string {
  if (c.diff === null) {
    if (c.missing === 'current') return `Kỳ này chưa có ${what}`;
    if (c.missing === 'previous') return `Kỳ trước chưa có ${what}`;
    return `Cả hai kỳ chưa có ${what}`;
  }
  if (c.diff === 0) return 'Bằng kỳ trước';
  const sign = c.diff > 0 ? '+' : '−';
  const value = Math.abs(c.diff).toLocaleString('vi-VN');
  return `${sign}${value}${unit ? ` ${unit}` : ''} so với kỳ trước`;
}

/**
 * Round tick values for a count axis from 0: steps of 1, 2 or 5 × 10ⁿ (never below 1, counts
 * are whole people), about `target` steps, the last tick ≥ max. All zero → [0, 1].
 */
export function niceTicks(max: number, target = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw)!,
  );
  const ticks: number[] = [];
  for (let t = 0; t < max + step; t += step) ticks.push(t);
  return ticks;
}

/** Where a chain of counts loses the most people: the step's index, before → after. */
export interface Drop {
  index: number;
  before: number;
  after: number;
  lost: number;
}

/**
 * The step that loses the most people, each count against the one just before it (so the
 * first count is never a drop). Ties: the earliest. Null when no step loses anyone.
 *
 * The chapter funnel passes how many learners STARTED each chapter, so the drop says where
 * people stop arriving ("24 started chapter 2, 11 started chapter 3"). Finished counts are
 * not used: against the enrolled count, chapter 1 was the biggest drop on nearly every track.
 */
export function biggestDrop(counts: number[]): Drop | null {
  let best: Drop | null = null;
  for (let index = 1; index < counts.length; index++) {
    const before = counts[index - 1];
    const after = counts[index];
    const lost = before - after;
    if (lost > 0 && (!best || lost > best.lost)) best = { index, before, after, lost };
  }
  return best;
}

/** An item "loses many" when fewer than this share of the item before it got it done… */
export const HIGH_DROP_KEEP = 0.7;
/** …and at least this many people did the item before (3 → 1 is noise, not a pattern). */
export const HIGH_DROP_MIN = 3;

interface FunnelItemLike {
  kind: 'lesson' | 'exercise';
  id: string;
  title: string;
  completed: number;
}

/** A lesson or exercise of the detail list, against the one before it of the same kind. */
export interface ItemStep extends FunnelItemLike {
  /**
   * done count of the previous lesson (for a lesson) or exercise (for an exercise) in the
   * same chapter; null for the first of its kind in the chapter
   */
  previous: number | null;
  /**
   * completed / previous as a whole percent; null without a previous one or when it is 0.
   * Above 100 when more people did this one: shown as "tăng", never as a drop.
   */
  keptPercent: number | null;
  /** see HIGH_DROP_KEEP and HIGH_DROP_MIN */
  highDrop: boolean;
}

/**
 * Every item against the previous item OF THE SAME KIND in its chapter: lessons against
 * lessons, exercises against exercises. Marking a lesson as read is optional, so comparing
 * an exercise with the lesson before it would show gains and losses that only say who
 * bothers to tick lessons.
 */
export function itemSteps<M extends { items: FunnelItemLike[] }>(
  modules: M[],
): (Omit<M, 'items'> & { items: ItemStep[] })[] {
  return modules.map((m) => {
    const last: Partial<Record<FunnelItemLike['kind'], number>> = {};
    return {
      ...m,
      items: m.items.map((item): ItemStep => {
        const previous = last[item.kind] ?? null;
        last[item.kind] = item.completed;
        return {
          ...item,
          previous,
          keptPercent: previous ? Math.round((item.completed / previous) * 100) : null,
          highDrop:
            previous !== null &&
            previous >= HIGH_DROP_MIN &&
            item.completed < previous * HIGH_DROP_KEEP,
        };
      }),
    };
  });
}

/** "0–25%", …, "100%" for a bucket of the progress histogram. */
export function bucketLabel(bucket: { from: number; to: number }): string {
  return bucket.from === bucket.to ? `${bucket.to}%` : `${bucket.from}–${bucket.to}%`;
}

/** "23/11 – 29/11": Monday → Sunday of a week in the weekly chart. */
export function weekRange(weekStart: string): string {
  const monday = Date.parse(`${weekStart}T00:00:00Z`);
  const sunday = new Date(monday + 6 * DAY_MS).toISOString().slice(0, 10);
  return `${weekLabel(weekStart)} – ${weekLabel(sunday)}`;
}
