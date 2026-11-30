import type { PeerReviewView } from '@hub/shared';
import { ApiError, api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { peerAnchor, reviewerLabel } from './peer-review';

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
        mentor. Thấy góp ý nào không phù hợp, hãy nhắn mentor của track.
      </p>
      <ol className="mt-3 space-y-3">
        {views.map((v) => (
          <li key={v.id} className="border-t border-[var(--border)] pt-3 text-sm">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-medium">{reviewerLabel(v)}</span>
              <time dateTime={v.createdAt} className="muted">
                {formatDateTime(v.createdAt)}
              </time>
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
          </li>
        ))}
      </ol>
    </details>
  );
}
