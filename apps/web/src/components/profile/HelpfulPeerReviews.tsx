import type { PeerReviewStats } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { api } from '@/lib/api';

/**
 * "Góp ý chéo hữu ích" on a member's profile (learning-hub#142): how many of the peer
 * reviews they gave were marked helpful by the submitter. A plain count, not a ranking,
 * and never which submissions. Nothing when it is 0, so it never reads as a score to
 * chase. Its own component so the profile page only renders it.
 */
export async function HelpfulPeerReviews({ login }: { login: string }) {
  const { data } = await api<{ data: PeerReviewStats }>(
    `/members/${encodeURIComponent(login)}/peer-review-stats`,
  );
  if (data.helpfulGiven === 0) return null;

  return (
    <section aria-labelledby="peer-help-heading" className="surface rounded-2xl p-5 text-sm">
      <h2 id="peer-help-heading" className="flex items-center gap-2 font-semibold">
        <Icon name="peerReview" size="sm" className="text-brand" />
        Góp ý chéo hữu ích
      </h2>
      <p className="mt-1">
        <span className="font-semibold">{data.helpfulGiven}</span> góp ý cho bạn cùng học được đánh
        dấu hữu ích.
      </p>
    </section>
  );
}
