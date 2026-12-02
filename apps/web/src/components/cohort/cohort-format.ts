import type {
  CohortChip,
  CohortMilestoneInput,
  CohortStanding,
  CohortWeek,
  ProblemDetails,
} from '@hub/shared';

/** Pure helpers for the đợt học (learning-hub#134), tested in cohort-format.test.ts. */

const DAY_MS = 24 * 60 * 60 * 1000;
const COHORT_CODE_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VIETNAM_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

/** "2026-12-06" → "06/12/2026" (a calendar day, no time zone involved). */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** "2026-12-07" → "Thứ Hai, 07/12/2026"; null when empty or malformed (#274). */
export function formatLongVietnamDay(day: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const parsed = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${VIETNAM_WEEKDAYS[parsed.getUTCDay()]}, ${formatDay(day)}`;
}

/** Client-side Vietnamese check for cohort code (#274). */
export function cohortCodeError(code: string): string | null {
  const trimmed = code.trim();
  if (!trimmed) return 'Hãy nhập mã đợt.';
  if (!COHORT_CODE_PATTERN.test(trimmed)) {
    return 'Mã đợt chỉ gồm chữ thường, số và dấu gạch ngang (ví dụ: git-study-jam-2026).';
  }
  return null;
}

export interface CohortFieldErrors {
  code?: string;
  title?: string;
  startsOn?: string;
  endsOn?: string;
  milestones?: string;
  milestoneRows: Record<number, { title?: string; dueOn?: string; moduleId?: string }>;
}

/**
 * Map API `ProblemError[]` paths (`endsOn`, `milestones.0.dueOn`, …) to field-level errors
 * with 1-based milestone numbering ("Mốc 1: …") so no technical path leaks to admins (#256).
 */
export function mapCohortErrors(errors?: ProblemDetails['errors']): CohortFieldErrors {
  const mapped: CohortFieldErrors = { milestoneRows: {} };
  if (!errors?.length) return mapped;
  for (const err of errors) {
    const path = err.path ?? '';
    const mMatch = /^milestones\.(\d+)(?:\.(\w+))?$/.exec(path);
    if (mMatch) {
      const idx = Number(mMatch[1]);
      const field = (mMatch[2] as 'title' | 'dueOn' | 'moduleId' | undefined) ?? 'dueOn';
      const label = `Mốc ${idx + 1}`;
      const text = err.message.startsWith(label) ? err.message : `${label}: ${err.message}`;
      mapped.milestoneRows[idx] = { ...mapped.milestoneRows[idx], [field]: text };
      continue;
    }
    if (path === 'code') mapped.code = err.message;
    else if (path === 'title') mapped.title = err.message;
    else if (path === 'startsOn') mapped.startsOn = err.message;
    else if (path === 'endsOn') mapped.endsOn = err.message;
    else if (path === 'milestones') mapped.milestones = err.message;
  }
  return mapped;
}

export function weekLabel(week: CohortWeek): string {
  if (week.phase === 'upcoming') return 'Chưa bắt đầu';
  if (week.phase === 'ended') return 'Đã kết thúc';
  return `Tuần ${week.week}/${week.weeks}`;
}

export function standingLabel(standing: CohortStanding): string {
  if (standing.kind === 'ahead') return 'Đi trước';
  if (standing.kind === 'on_time') return 'Đúng hạn';
  return `Chậm ${standing.milestones} mốc`;
}

/** "Đợt Study Jam · Tuần 2/4 · mốc tới: Nhánh trước 13/12/2026" */
export function chipLabel(chip: CohortChip): string {
  const parts = [`Đợt ${chip.title}`, weekLabel(chip.week)];
  if (chip.next) parts.push(`mốc tới: ${chip.next.title} trước ${formatDay(chip.next.dueOn)}`);
  return parts.join(' · ');
}

export function cohortPageHref(trackSlug: string, code?: string): string {
  const base = `/tracks/${encodeURIComponent(trackSlug)}/cohort`;
  return code ? `${base}?code=${encodeURIComponent(code)}` : base;
}

export function inviteHref(trackSlug: string, code: string): string {
  return `/tracks/${encodeURIComponent(trackSlug)}?cohort=${encodeURIComponent(code)}`;
}

function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Sunday of the week (Monday first) that contains this day. */
function sundayOf(day: string): string {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(day, 6 - weekday);
}

/**
 * Validation message for the cohort date pair (learning-hub#227): returns a Vietnamese
 * error when the end date precedes the start date, null otherwise.
 */
export function cohortDateError(startsOn: string, endsOn: string): string | null {
  if (startsOn && endsOn && endsOn < startsOn) {
    return 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.';
  }
  return null;
}

/**
 * The form's default: one milestone per chapter, spread evenly over the cohort's weeks,
 * each due on the Sunday of its week (the last one on the end day at the latest).
 */
export function defaultMilestones(
  modules: { id: string; title: string }[],
  startsOn: string,
  endsOn: string,
): CohortMilestoneInput[] {
  if (!startsOn || !endsOn || endsOn < startsOn) return [];
  const firstSunday = sundayOf(startsOn);
  const weeks =
    Math.round((Date.parse(sundayOf(endsOn)) - Date.parse(firstSunday)) / DAY_MS / 7) + 1;
  return modules.map((m, i) => {
    const week = Math.ceil(((i + 1) * weeks) / modules.length);
    const due = addDays(firstSunday, (week - 1) * 7);
    return { moduleId: m.id, title: m.title, dueOn: due > endsOn ? endsOn : due };
  });
}

type ModuleOption = { id: string; title: string };

/**
 * The milestone that "Thêm mốc" adds (learning-hub#179): the first chapter that has no
 * milestone yet, in track order; when every chapter has one, the chapter after the last
 * milestone's. Due on the cohort's end day, which the admin then moves.
 */
export function nextMilestone(
  modules: ModuleOption[],
  milestones: CohortMilestoneInput[],
  endsOn: string,
): CohortMilestoneInput | null {
  if (modules.length === 0) return null;
  const used = new Set(milestones.map((m) => m.moduleId));
  let next = modules.find((m) => !used.has(m.id));
  if (!next) {
    const lastIndex = modules.findIndex((m) => m.id === milestones.at(-1)?.moduleId);
    next = modules[(lastIndex + 1) % modules.length];
  }
  return { moduleId: next.id, title: next.title, dueOn: endsOn };
}

/**
 * A milestone moved to another chapter (learning-hub#179). Its title follows the chapter
 * while it is empty or still the old chapter's title; a title the admin typed is kept.
 */
export function withModule(
  milestone: CohortMilestoneInput,
  moduleId: string,
  modules: ModuleOption[],
): CohortMilestoneInput {
  const oldTitle = modules.find((m) => m.id === milestone.moduleId)?.title;
  const newTitle = modules.find((m) => m.id === moduleId)?.title;
  const title = milestone.title.trim();
  const followsChapter = title === '' || title === oldTitle;
  return {
    ...milestone,
    moduleId,
    title: followsChapter && newTitle ? newTitle : milestone.title,
  };
}
