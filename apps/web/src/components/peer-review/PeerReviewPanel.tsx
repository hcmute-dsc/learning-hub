import type { PeerReviewInvite } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api';
import { PeerReviewWorkspace } from './PeerReviewWorkspace';

/**
 * "Góp ý cho bạn khác" on a project's page (learning-hub#142, #261, #278). Shown only once the
 * member has completed the project: it offers one submission of the same exercise that waits
 * for a mentor, the one with the fewest peer reviews.
 */
export async function PeerReviewPanel({ exerciseId }: { exerciseId: string }) {
  const { data: invite } = await api<{ data: PeerReviewInvite }>(
    `/exercises/${encodeURIComponent(exerciseId)}/peer-review`,
  );
  if (!invite.completed) return null;

  return (
    <section aria-labelledby="peer-review-title" className="surface rounded-2xl p-5">
      <h2 id="peer-review-title" className="flex items-center gap-2 text-lg font-semibold">
        <Icon name="peerReview" size="md" className="text-[var(--muted)]" />
        Góp ý cho bạn khác
      </h2>
      <p className="muted mt-1 text-sm">
        Bạn đã xong bài này. Đọc bài của bạn khác và góp ý theo tiêu chí chấm: vừa giúp bạn ấy, vừa
        giúp bạn hiểu sâu hơn. Hôm nay: {invite.doneToday}/{invite.dailyLimit} bài.
      </p>
      <PeerReviewWorkspace invite={invite} />
    </section>
  );
}
