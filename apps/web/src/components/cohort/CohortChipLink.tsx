import Link from 'next/link';
import type { CohortChip } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { chipLabel, cohortPageHref } from './cohort-format';

/** "Đợt … · Tuần X/Y · mốc tới: … trước …" linking to the cohort page (learning-hub#134). */
export function CohortChipLink({ chip }: { chip: CohortChip }) {
  return (
    <Link
      href={cohortPageHref(chip.trackSlug)}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft px-3 py-1 text-sm text-brand hover:border-brand-500"
    >
      <Icon name="calendar" size="sm" />
      <span className="truncate">{chipLabel(chip)}</span>
    </Link>
  );
}
