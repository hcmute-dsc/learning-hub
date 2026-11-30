'use client';

import { useState } from 'react';
import type { AdminCohortRow, AdminCohortsView } from '@hub/shared';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { CohortForm } from './CohortForm';
import { inviteHref } from './cohort-format';

const BUTTON =
  'press rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:border-brand-500 disabled:opacity-50';

/** Copy the invitation link, edit, and delete (only while nobody joined) one cohort. */
export function CohortRowActions({
  cohort,
  tracks,
}: {
  cohort: AdminCohortRow;
  tracks: AdminCohortsView['tracks'];
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const { run, busy, problem } = useMutation();

  async function copy() {
    const link = `${window.location.origin}${inviteHref(cohort.track.slug, cohort.code)}`;
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setCopied(true);
  }

  async function remove() {
    await run(() => sendJson(`/admin/cohorts/${encodeURIComponent(cohort.id)}`, 'DELETE'));
    setConfirming(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={BUTTON}>
          {copied ? 'Đã chép link mời' : 'Chép link mời'}
        </button>
        <button type="button" onClick={() => setEditing((v) => !v)} className={BUTTON}>
          {editing ? 'Đóng' : 'Sửa'}
        </button>
        {cohort.members === 0 && (
          <button type="button" onClick={() => setConfirming(true)} className={BUTTON}>
            Xoá
          </button>
        )}
      </div>
      {editing && (
        <div className="surface rounded-lg p-3">
          <CohortForm tracks={tracks} cohort={cohort} onDone={() => setEditing(false)} />
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        title={`Xoá đợt ${cohort.title}?`}
        confirmLabel="Xoá đợt"
        danger
        busy={busy}
        onConfirm={remove}
        onCancel={() => setConfirming(false)}
      >
        <p>Chưa có ai tham gia đợt này. Các mốc của đợt cũng bị xoá.</p>
      </ConfirmDialog>
      <ProblemAlert problem={problem} />
    </div>
  );
}
