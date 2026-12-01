'use client';

import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';

/**
 * "Gỡ khỏi trang trưng bày" (DELETE /showcase/:id). The owner sees it on their own
 * projects, an admin on every project (the API decides; the card only shows it when the
 * entry says `canRemove`). Asks once, since taking it down deletes the entry.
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

  async function remove() {
    if (!window.confirm(`Gỡ dự án "${title}" khỏi trang trưng bày?`)) return;
    await run(() => sendJson<void>(`/showcase/${encodeURIComponent(entryId)}`, 'DELETE'));
  }

  return (
    <div>
      <button
        type="button"
        onClick={remove}
        disabled={busy}
        aria-busy={busy}
        className="press rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-red-700 hover:border-red-500 disabled:cursor-not-allowed disabled:opacity-60 dark:text-red-300"
      >
        {busy ? 'Đang gỡ…' : label}
      </button>
      <ProblemAlert problem={problem} />
    </div>
  );
}
