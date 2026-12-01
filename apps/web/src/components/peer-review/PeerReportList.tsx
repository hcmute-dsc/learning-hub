import Link from 'next/link';
import type { PeerReportItem } from '@hub/shared';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { peerAnchor } from './peer-review';

/**
 * Peer reviews that their submitter reported (learning-hub#142), on the mentors' review
 * queue: the place mentors and admins already open every day. Each links to the review
 * page of that submission, where the advice can be hidden or kept. Nothing when empty.
 */
export async function PeerReportList() {
  const { data: reports } = await api<{ data: PeerReportItem[] }>('/peer-reviews/reports');
  if (reports.length === 0) return null;

  return (
    <section
      aria-labelledby="peer-reports-title"
      className="surface motion-fade-up rounded-2xl border-l-4 border-amber-500 p-5"
    >
      <h2 id="peer-reports-title" className="font-semibold">
        <span aria-hidden>🚩 </span>Góp ý chéo bị báo cáo ({reports.length})
      </h2>
      <p className="muted mt-1 text-sm">
        Bạn nộp bài thấy góp ý này không phù hợp. Mở bài để ẩn góp ý hoặc giữ lại.
      </p>
      <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
        {reports.map((r) => (
          <li key={r.peerReviewId} className="py-2">
            <Link
              href={`/review/${encodeURIComponent(r.submissionId)}#${peerAnchor(r.submissionId)}`}
              className="font-medium text-brand-600 hover:underline"
            >
              {r.exerciseTitle}
            </Link>
            <span className="muted">
              {' · '}
              <time dateTime={r.reportedAt}>{formatDateTime(r.reportedAt)}</time>
            </span>
            {r.reason && <p className="mt-0.5 whitespace-pre-line">{r.reason}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
