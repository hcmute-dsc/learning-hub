import type { QaHelperStats } from '@hub/shared';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api';

/**
 * "Người giúp đỡ" on /u/<login> (learning-hub#139 part 2): shown once a member has an answer
 * in Hỏi đáp marked helpful, with the count only (never the answers). A failed load just
 * leaves the label out; the rest of the profile still shows.
 */
export async function HelperLabel({ login }: { login: string }) {
  let stats: QaHelperStats;
  try {
    stats = (await api<{ data: QaHelperStats }>(`/members/${encodeURIComponent(login)}/qa-helper`))
      .data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err; // redirects to /login keep working
    return null;
  }
  if (!stats.helper) return null;
  return (
    <p className="mt-2" title="Số câu trả lời trong Hỏi đáp được đánh dấu hữu ích">
      <Badge tone="success">
        <Icon name="mentoring" size="sm" />
        Người giúp đỡ · {stats.helpfulAnswers} câu trả lời hữu ích
      </Badge>
    </p>
  );
}
