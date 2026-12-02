'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Bỏ nhận": DELETE /reviews/:id gives the submission back to the queue, then goes back
 * to the queue (#277). The reviewer uses it, or an admin to free a forgotten claim.
 */
export function ReleaseButton({
  reviewId,
  label = 'Bỏ nhận',
}: {
  reviewId: string;
  label?: string;
}) {
  const router = useRouter();
  const { run, busy, problem } = useMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function release() {
    const result = await run(() =>
      sendJson<void>(`/reviews/${encodeURIComponent(reviewId)}`, 'DELETE'),
    );
    if (result.ok) {
      setConfirmOpen(false);
      router.push('/review');
    }
  }

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        aria-busy={busy}
      >
        {busy ? 'Đang bỏ nhận…' : label}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Bỏ nhận review này?"
        confirmLabel="Bỏ nhận"
        danger
        busy={busy}
        onConfirm={() => void release()}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>Bài nộp sẽ quay lại hàng đợi để mentor khác có thể nhận review.</p>
      </ConfirmDialog>
      <ProblemAlert problem={problem} />
    </div>
  );
}
