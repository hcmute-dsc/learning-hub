import type { PeerReviewInvite } from '@hub/shared';
import { api } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { PeerReviewForm } from './PeerReviewForm';

/**
 * "Góp ý cho bạn khác" on a project's page (learning-hub#142). Shown only once the
 * member has completed the project: it offers one submission of the same exercise that
 * waits for a mentor, the one with the fewest peer reviews.
 */
export async function PeerReviewPanel({ exerciseId }: { exerciseId: string }) {
  const { data: invite } = await api<{ data: PeerReviewInvite }>(
    `/exercises/${encodeURIComponent(exerciseId)}/peer-review`,
  );
  if (!invite.completed) return null;
  const { candidate } = invite;

  return (
    <section aria-labelledby="peer-review-title" className="surface rounded-2xl p-5">
      <h2 id="peer-review-title" className="flex items-center gap-2 text-lg font-semibold">
        <span aria-hidden>👥</span>Góp ý cho bạn khác
      </h2>
      <p className="muted mt-1 text-sm">
        Bạn đã xong bài này. Đọc bài của bạn khác và góp ý theo rubric: vừa giúp bạn ấy, vừa giúp
        bạn hiểu sâu hơn. Hôm nay: {invite.doneToday}/{invite.dailyLimit} bài.
      </p>

      {invite.blocker ? (
        <p className="mt-3 text-sm">{invite.blocker}</p>
      ) : !candidate ? (
        <p className="mt-3 text-sm">Hiện chưa có bài nào của bạn khác đang chờ review.</p>
      ) : (
        <div className="mt-4 space-y-2 rounded-lg border border-[var(--border)] p-3 text-sm">
          <p className="muted text-xs">
            Bài nộp lần {candidate.attempt} ·{' '}
            <time dateTime={candidate.submittedAt}>{formatDateTime(candidate.submittedAt)}</time>
          </p>
          {candidate.sourceUrl && (
            <p className="break-all">
              <a
                href={candidate.sourceUrl}
                rel="noopener noreferrer"
                target="_blank"
                className="font-mono font-medium underline underline-offset-2 hover:text-brand-700"
              >
                {candidate.sourceUrl}
              </a>
            </p>
          )}
          {candidate.note && (
            <blockquote className="border-l-2 border-[var(--border)] pl-3 whitespace-pre-line">
              {candidate.note}
            </blockquote>
          )}
          <PeerReviewForm
            key={candidate.submissionId}
            submissionId={candidate.submissionId}
            rubric={invite.rubric}
          />
        </div>
      )}
    </section>
  );
}
