import Link from 'next/link';
import type { CompletedReview, ExerciseState, ItemRef } from '@hub/shared';
import { exerciseHref } from '@/components/learn/links';
import { Markdown } from '@/components/markdown/Markdown';
import { reviewAnchor } from '@/components/review/ReviewCard';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import { CheckIcon } from './CheckIcon';
import { TONE_CLASS, statusBanner } from './exercise-status';

const BANNER_ICON: Partial<Record<ExerciseState, IconName>> = {
  locked: 'locked',
  testing: 'pending',
  in_review: 'inReview',
  needs_changes: 'edit',
  completed: 'done',
};

/**
 * Colored message under the exercise title for states that need words: locked (with
 * links to the prerequisites), testing, in review, and needs changes (#251, #254).
 */
export function ExerciseStatusBanner({
  state,
  lockedBy,
  review = null,
}: {
  state: ExerciseState;
  lockedBy: ItemRef[];
  review?: { submissionId: string; review: CompletedReview } | null;
}) {
  const banner = statusBanner(state);
  if (!banner) return null;
  const completed = state === 'completed';
  const icon = BANNER_ICON[state] ?? 'info';

  return (
    <div
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${TONE_CLASS[banner.tone]}`}
    >
      {completed ? (
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success-solid text-white shadow"
        >
          <CheckIcon className="h-5 w-5" />
        </span>
      ) : (
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--surface)]"
        >
          <Icon name={icon} size="md" />
        </span>
      )}
      <div className="min-w-0 pt-0.5">
        <p className="font-semibold">{banner.title}</p>
        <p className="mt-0.5">{banner.body}</p>
        {state === 'locked' && lockedBy.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {lockedBy.map((item) => (
              <li key={item.id}>
                <Link
                  href={exerciseHref(item.id)}
                  className="press inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 font-medium hover:border-brand-500"
                >
                  {item.title} <span aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {review && <ReviewNote {...review} showSummary={state === 'needs_changes'} />}
      </div>
    </div>
  );
}

function ReviewNote({
  submissionId,
  review,
  showSummary,
}: {
  submissionId: string;
  review: CompletedReview;
  showSummary: boolean;
}) {
  return (
    <div className="mt-3 space-y-2 border-t border-current/20 pt-3">
      <p>
        Mentor <span className="font-semibold">{review.reviewer.displayName}</span>
        {review.rubricTotal !== null && (
          <>
            {' '}
            chấm{' '}
            <span className="font-mono font-semibold tabular-nums">{review.rubricTotal}/100</span>
          </>
        )}
        .
      </p>
      {showSummary && review.summaryMd && (
        <div className="rounded-lg bg-[var(--surface)] p-3 text-[var(--text)]">
          <Markdown source={review.summaryMd} />
        </div>
      )}
      <a
        href={`#${reviewAnchor(submissionId)}`}
        className="inline-block font-medium underline underline-offset-2"
      >
        Xem nhận xét đầy đủ trong lịch sử nộp bài <span aria-hidden>↓</span>
      </a>
    </div>
  );
}
