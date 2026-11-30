import Link from 'next/link';
import type { SpacedReviewSummary } from '@hub/shared';
import { SPACED_REVIEW_HREF, dueText } from '@/components/spaced-review/spaced-review';

/**
 * "Ôn tập 5 phút" on the dashboard (learning-hub#141): how many cards are due today. Not shown
 * when the member turned the review off; the link to /settings says where.
 */
export function ReviewWidget({ summary }: { summary: SpacedReviewSummary }) {
  return (
    <section aria-labelledby="spaced-review-heading" className="surface rounded-2xl p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="spaced-review-heading" className="text-xl font-bold">
          Ôn tập 5 phút
        </h2>
        <Link href="/settings#spaced-review" className="muted text-xs hover:underline">
          Tắt trong cài đặt
        </Link>
      </div>
      <p className="muted mt-2 text-sm">{dueText(summary.dueCount)}</p>
      {summary.dueCount > 0 && (
        <Link
          href={SPACED_REVIEW_HREF}
          className="press mt-4 inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          Bắt đầu ôn
        </Link>
      )}
    </section>
  );
}
