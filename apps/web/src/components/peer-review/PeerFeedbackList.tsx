import type { PeerReviewView } from '@hub/shared';
import { ApiError, api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { PeerFeedbackActions } from './PeerFeedbackActions';
import { feedbackBadges, peerAnchor, reviewerLabel, type FeedbackTone } from './peer-review';

const TONE: Record<FeedbackTone, string> = {
  good: 'bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200',
  warn: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  muted: 'border border-[var(--border)] text-[var(--muted)]',
};

/**
 * Peer advice on one submission (learning-hub#142): for its author on the exercise page
 * and for mentors on the review page. The API answers 403 to anyone else, and then
 * nothing is shown. Advice only: it never changes the submission's result.
 */
export async function PeerFeedbackList({ submissionId }: { submissionId: string }) {
  let views: PeerReviewView[];
  try {
    views = (
      await api<{ data: PeerReviewView[] }>(
        `/submissions/${encodeURIComponent(submissionId)}/peer-reviews`,
      )
    ).data;
  } catch (e) {
    if (e instanceof ApiError && (e.problem.status === 403 || e.problem.status === 404)) {
      return null;
    }
    throw e;
  }
  if (views.length === 0) return null;

  return (
    <details
      open
      id={peerAnchor(submissionId)}
      className="mt-2 scroll-mt-24 rounded-lg border border-[var(--border)] p-3"
    >
      <summary className="cursor-pointer text-sm font-medium">
        <span aria-hidden>👥 </span>Góp ý chéo ({views.length})
      </summary>
      <p className="muted mt-1 text-xs">
        Từ bạn cùng học đã hoàn thành bài này. Chỉ để tham khảo, không thay kết quả review của
        mentor.
        {/* All views of one list share canReact: the viewer is the author or not. */}
        {views[0]?.canReact
          ? ' Góp ý nào giúp bạn thì đánh dấu “Hữu ích”; không phù hợp thì bấm “Báo cáo” để mentor xem.'
          : ' Người nộp bài có thể báo cáo góp ý không phù hợp; bạn ẩn hoặc giữ lại góp ý đó.'}
      </p>
      <ol className="mt-3 space-y-3">
        {views.map((v) => (
          <li key={v.id} className="border-t border-[var(--border)] pt-3 text-sm">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-medium">{reviewerLabel(v)}</span>
              <time dateTime={v.createdAt} className="muted">
                {formatDateTime(v.createdAt)}
              </time>
              {feedbackBadges(v).map((b) => (
                <span key={b.label} className={`rounded-full px-2 py-0.5 ${TONE[b.tone]}`}>
                  {b.label}
                </span>
              ))}
            </div>
            {v.notes.some((n) => n.note) && (
              <dl className="mt-2 space-y-1">
                {v.notes
                  .filter((n) => n.note)
                  .map((n) => (
                    <div key={n.criterion}>
                      <dt className="text-xs font-medium">{n.criterion}</dt>
                      <dd className="whitespace-pre-line">{n.note}</dd>
                    </div>
                  ))}
              </dl>
            )}
            {/* Plain text, not Markdown: written by members for members. */}
            <p className="mt-2 whitespace-pre-line">{v.summary}</p>
            <PeerFeedbackActions view={v} />
          </li>
        ))}
      </ol>
    </details>
  );
}
