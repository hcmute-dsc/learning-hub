'use client';

import { useState } from 'react';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Gỡ khỏi trang trưng bày" (DELETE /showcase/:id, #277). The owner sees it on their own
 * projects, an admin on every project (the API decides; the card only shows it when the
 * entry says `canRemove`). Asks once via ConfirmDialog, since taking it down deletes the entry.
 */
export function RemoveEntryButton({
  entryId,
  title,
  label = 'Gỡ khỏi trang trưng bày',
}: {
  entryId: string;
  title: string;
  label?: string;
}) {
  const { run, busy, problem } = useMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function remove() {
    const res = await run(() =>
      sendJson<void>(`/showcase/${encodeURIComponent(entryId)}`, 'DELETE'),
    );
    if (res.ok) setConfirmOpen(false);
  }

  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        aria-busy={busy}
        className="text-danger"
      >
        {busy ? 'Đang gỡ…' : label}
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        title="Gỡ dự án khỏi trang trưng bày?"
        confirmLabel="Gỡ dự án"
        danger
        busy={busy}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmOpen(false)}
      >
        <p>
          Dự án <span className="font-medium">&ldquo;{title}&rdquo;</span> sẽ không còn hiển thị
          trên trang trưng bày.
        </p>
      </ConfirmDialog>
      <ProblemAlert problem={problem} />
    </div>
  );
}
