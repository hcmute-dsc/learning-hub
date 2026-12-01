'use client';

import { useRouter } from 'next/navigation';
import { REPORT_NO_COHORT, type ShowcaseCohortOption } from '@hub/shared';
import {
  cohortChoices,
  cohortLabel,
  showcaseHref,
  withCohort,
  withTrack,
  type ShowcaseFilter,
} from './showcase';

const SELECT_CLASS =
  'min-w-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5';

/**
 * Track and cohort (đợt học) menus of /showcase (learning-hub#140). Every choice is a URL
 * (showcaseHref), like the leaderboard filters, so a filtered page can be shared.
 */
export function ShowcaseFilters({
  filter,
  tracks,
  cohorts,
}: {
  filter: ShowcaseFilter;
  tracks: { slug: string; title: string }[];
  cohorts: ShowcaseCohortOption[];
}) {
  const router = useRouter();
  const go = (next: ShowcaseFilter) => router.push(showcaseHref(next), { scroll: false });
  const choices = cohortChoices(cohorts, filter.track);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <label className="flex items-center gap-2 text-sm">
        <span className="muted w-16 shrink-0 sm:w-auto">Lộ trình</span>
        <select
          value={filter.track ?? ''}
          onChange={(e) => go(withTrack(filter, e.target.value || undefined, cohorts))}
          className={`${SELECT_CLASS} flex-1 sm:flex-none`}
        >
          <option value="">Tất cả lộ trình</option>
          {tracks.map((t) => (
            <option key={t.slug} value={t.slug}>
              {t.title}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center gap-2 text-sm">
        <span className="muted w-16 shrink-0 sm:w-auto">Đợt học</span>
        <select
          value={filter.cohort ?? ''}
          onChange={(e) => go(withCohort(filter, e.target.value || undefined, cohorts))}
          className={`${SELECT_CLASS} flex-1 sm:flex-none`}
        >
          <option value="">Tất cả đợt</option>
          {choices.map((c) => (
            <option key={c.code} value={c.code}>
              {cohortLabel(c, tracks, !!filter.track)}
            </option>
          ))}
          <option value={REPORT_NO_COHORT}>Tự học (không theo đợt)</option>
        </select>
      </label>
    </div>
  );
}
