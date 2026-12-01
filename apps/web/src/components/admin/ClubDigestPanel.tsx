'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  CLUB_DIGEST_NOTE_MAX,
  DIGEST_PRAISE_MIN_PERCENT,
  TOP_TRACK_MIN_MEMBERS,
  type ClubDigestStatus,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { formatDateTime } from '@/lib/format';
import { useMutation } from '@/lib/use-mutation';
import { ConfirmDialog } from './ConfirmDialog';
import {
  DIGEST_STATE_LABEL,
  digestActions,
  isWeekChanged,
  toggleHidden,
  WEEK_CHANGED_MESSAGE,
} from './club-digest';

/**
 * Weekly club digest (learning-hub#137): the admin reads last week's digest, adds a note,
 * unticks members who should not be named, then posts it or edits the posted one.
 */
export function ClubDigestPanel({ status }: { status: ClubDigestStatus }) {
  const { run, busy, problem } = useMutation();
  const router = useRouter();
  const [note, setNote] = useState(status.note);
  const [hidden, setHidden] = useState(status.hiddenUserIds);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const actions = digestActions(status, hidden);
  const { preview } = status;

  async function send(action: 'post' | 'update') {
    setDone(null);
    const res = await run(() =>
      sendJson<ClubDigestStatus>(`/admin/club-digest/${action}`, 'POST', {
        weekId: status.weekId,
        note,
        hiddenUserIds: hidden,
      }),
    );
    setConfirming(false);
    if (res.ok) setDone(action === 'post' ? 'Đã đăng bản tin.' : 'Đã sửa bản tin trên Discord.');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm">
        <span className="muted">Trạng thái: </span>
        <span className="font-medium">{DIGEST_STATE_LABEL[status.state]}</span>
        {status.postedAt && (
          <span className="muted"> · đăng lúc {formatDateTime(status.postedAt)}</span>
        )}
        {status.updatedAt && (
          <span className="muted"> · sửa lúc {formatDateTime(status.updatedAt)}</span>
        )}
      </p>

      <div>
        <h3 className="text-sm font-semibold">Vừa hoàn thành (bỏ chọn để không nêu tên)</h3>
        {preview.finishers.length === 0 ? (
          <p className="muted mt-1 text-sm italic">Chưa có ai.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-sm">
            {preview.finishers.map((f) => (
              <li key={f.user.id}>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={!hidden.includes(f.user.id)}
                    onChange={() => setHidden((list) => toggleHidden(list, f.user.id))}
                  />
                  <span>
                    <strong>{f.user.displayName}</strong>
                    {f.tracks.length > 0 && <> về đích track {f.tracks.join(', ')}</>}
                    {f.tracks.length > 0 && f.chapters.length > 0 && ';'}
                    {f.chapters.length > 0 && <> xong chặng {f.chapters.join(', ')}</>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold">
          Được mentor khen (review đạt từ {DIGEST_PRAISE_MIN_PERCENT}% điểm rubric)
        </h3>
        {preview.praised.length === 0 ? (
          <p className="muted mt-1 text-sm italic">Chưa có.</p>
        ) : (
          <ul className="mt-1 space-y-1 text-sm">
            {preview.praised.map((p) => (
              <li key={p.user.id}>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={!hidden.includes(p.user.id)}
                    onChange={() => setHidden((list) => toggleHidden(list, p.user.id))}
                  />
                  <span>
                    <strong>{p.user.displayName}</strong> — bài “{p.exercise}” (mentor {p.mentor})
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="muted">Track sôi nổi nhất</dt>
        <dd>
          {preview.topTrack
            ? `${preview.topTrack.title} — ${preview.topTrack.completions} bài, ${preview.topTrack.members} thành viên${preview.topTrack.members < TOP_TRACK_MIN_MEMBERS ? ` (dưới ${TOP_TRACK_MIN_MEMBERS} người nên Discord không ghi số người)` : ''}`
            : 'Chưa có'}
        </dd>
        <dt className="muted">Review</dt>
        <dd>
          {preview.reviews.count} bài
          {preview.reviews.topMentor &&
            ` · nhiều nhất: ${preview.reviews.topMentor.displayName} (${preview.reviews.topMentor.count})`}
        </dd>
      </dl>

      <label className="block text-sm">
        <span className="font-semibold">Lời mở đầu (không bắt buộc)</span>
        <textarea
          value={note}
          maxLength={CLUB_DIGEST_NOTE_MAX}
          rows={2}
          onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full rounded-md border border-[var(--border)] bg-transparent p-2"
        />
      </label>

      <div className="flex flex-wrap gap-3">
        {status.state !== 'posted' ? (
          <button
            type="button"
            disabled={!actions.canPost || busy}
            onClick={() => setConfirming(true)}
            className="press rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            Đăng bản tin
          </button>
        ) : (
          <button
            type="button"
            disabled={!actions.canUpdate || busy}
            onClick={() => send('update')}
            className="press rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium hover:border-brand-500 disabled:opacity-50"
          >
            {busy ? 'Đang cập nhật…' : 'Cập nhật'}
          </button>
        )}
      </div>
      {actions.hint && <p className="muted text-sm">{actions.hint}</p>}
      {done && (
        <p role="status" className="text-sm text-green-700 dark:text-green-400">
          {done}
        </p>
      )}
      {isWeekChanged(problem) ? (
        <p role="alert" className="text-sm text-amber-700 dark:text-amber-400">
          {WEEK_CHANGED_MESSAGE}
        </p>
      ) : (
        <ProblemAlert problem={problem} />
      )}
      <ConfirmDialog
        open={confirming}
        title={`Đăng bản tin tuần ${status.weekId}?`}
        confirmLabel="Đăng"
        busy={busy}
        onConfirm={() => send('post')}
        onCancel={() => setConfirming(false)}
      >
        Bản tin hiện ngay trên kênh Discord của HCMUTE DSC, không tag ai. Mỗi tuần chỉ đăng một lần;
        sau đó dùng “Cập nhật” để sửa.
      </ConfirmDialog>
    </div>
  );
}
