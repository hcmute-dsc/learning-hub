import Link from 'next/link';
import type { SpacedReviewSummary } from '@hub/shared';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { SPACED_REVIEW_HREF, dueText } from '@/components/spaced-review/spaced-review';

/**
 * "Ôn tập 5 phút" on the dashboard (learning-hub#141): how many cards are due today. Not shown
 * when the member turned the review off; the link to /settings says where.
 */
export function ReviewWidget({ summary }: { summary: SpacedReviewSummary }) {
  return (
    <section aria-labelledby="spaced-review-heading" className="surface rounded-2xl p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="inline-grid size-10 shrink-0 place-items-center rounded-lg border border-info-line bg-info-soft text-info"
          >
            <Icon name="spacedReview" size="md" />
          </span>
          <div>
            <h2 id="spaced-review-heading" className="text-base font-semibold">
              Ôn tập 5 phút
            </h2>
            <p className="muted text-xs">{dueText(summary.dueCount)}</p>
          </div>
        </div>
        {summary.dueCount > 0 && <Badge tone="info">{summary.dueCount} thẻ</Badge>}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {summary.dueCount > 0 ? (
          <ButtonLink href={SPACED_REVIEW_HREF} variant="secondary" size="sm">
            Bắt đầu ôn
            <Icon name="next" size="sm" />
          </ButtonLink>
        ) : (
          <span className="muted text-xs">Hôm nay đã xong hết thẻ ôn tập.</span>
        )}
        <Link
          href="/settings#spaced-review"
          className="inline-flex min-h-11 shrink-0 items-center text-sm text-[var(--muted)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-brand hover:decoration-brand sm:min-h-7 sm:text-xs"
        >
          Ẩn trong Cài đặt
        </Link>
      </div>
    </section>
  );
}
