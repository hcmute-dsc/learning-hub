import Link from 'next/link';
import type { CohortChip } from '@hub/shared';
import { chipLabel, cohortPageHref } from './cohort-format';

/** "Đợt … · Tuần X/Y · mốc tới: … trước …" linking to the cohort page (learning-hub#134). */
export function CohortChipLink({ chip }: { chip: CohortChip }) {
  return (
    <Link
      href={cohortPageHref(chip.trackSlug)}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-500/40 bg-brand-50 px-3 py-1 text-sm text-brand-800 hover:border-brand-500 dark:bg-white/5 dark:text-brand-200"
    >
      <span aria-hidden>🗓️</span>
      <span className="truncate">{chipLabel(chip)}</span>
    </Link>
  );
}
