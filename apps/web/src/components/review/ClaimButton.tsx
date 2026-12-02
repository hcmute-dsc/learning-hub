'use client';

import { useRouter } from 'next/navigation';
import type { OpenReview } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Nhận review": POST /submissions/:id/reviews. From the queue it then opens the review
 * page; on the review page itself (`openAfter = false`) the refreshed page shows the form.
 * A 409 (someone else was faster) is shown as an error, and the refresh updates the row.
 */
export function ClaimButton({
  submissionId,
  openAfter,
  compact = false,
}: {
  submissionId: string;
  openAfter: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const { run, busy, problem } = useMutation();

  async function claim() {
    const result = await run(() =>
      sendJson<OpenReview>(`/submissions/${encodeURIComponent(submissionId)}/reviews`, 'POST'),
    );
    if (result.ok && openAfter) router.push(`/review/${submissionId}`);
  }

  return (
    <div>
      <Button
        type="button"
        variant="primary"
        size={compact ? 'sm' : 'md'}
        block={!compact}
        onClick={claim}
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? 'Đang nhận…' : 'Nhận review'}
      </Button>
      <ProblemAlert problem={problem} />
    </div>
  );
}
