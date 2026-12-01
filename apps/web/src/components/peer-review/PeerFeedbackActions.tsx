'use client';

import { useId, useState, type FormEvent } from 'react';
import {
  PEER_REPORT_REASON_MAX,
  type PeerModerationAction,
  type PeerReviewView,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { helpfulLockReason } from './peer-review';

const BUTTON_CLASS =
  'press min-h-11 rounded-lg border border-[var(--border)] px-3 text-xs font-medium hover:border-brand-500 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:py-1.5';

const path = (id: string, action: string) => `/peer-reviews/${encodeURIComponent(id)}/${action}`;

/**
 * Under one peer review (learning-hub#142): "Hữu ích" and "Báo cáo" for the submission's
 * author, hide / show again / keep for mentors and admins. Nothing for anyone else.
 */
export function PeerFeedbackActions({ view }: { view: PeerReviewView }) {
  if (view.canReact) return <AuthorActions view={view} />;
  if (view.canModerate) return <StaffActions view={view} />;
  return null;
}

function AuthorActions({ view }: { view: PeerReviewView }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const locked = helpfulLockReason(view);

  async function report(event: FormEvent) {
    event.preventDefault();
    const result = await run(() =>
      sendJson<PeerReviewView>(path(view.id, 'report'), 'POST', {
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    );
    if (result.ok) setReporting(false);
  }

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs sm:min-h-0">
          <input
            type="checkbox"
            checked={view.helpful}
            disabled={busy || locked !== null}
            aria-busy={busy}
            onChange={(e) =>
              run(() =>
                sendJson<PeerReviewView>(path(view.id, 'helpful'), 'PUT', {
                  helpful: e.target.checked,
                }),
              )
            }
          />
          <span>
            <span aria-hidden>👍 </span>Hữu ích
          </span>
        </label>
        {!view.report && !view.helpful && !reporting && (
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={busy}
            onClick={() => setReporting(true)}
          >
            <span aria-hidden>🚩 </span>Báo cáo
          </button>
        )}
      </div>
      {locked && view.helpful && <p className="muted text-xs">{locked}</p>}
      {reporting && (
        <form onSubmit={report} className="space-y-2 rounded-lg border border-[var(--border)] p-3">
          <label htmlFor={`${id}-reason`} className="text-xs font-medium">
            Vì sao góp ý này không phù hợp?{' '}
            <span className="muted font-normal">(không bắt buộc)</span>
          </label>
          <textarea
            id={`${id}-reason`}
            rows={2}
            maxLength={PEER_REPORT_REASON_MAX}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
          />
          <p className="muted text-xs">
            Mentor sẽ xem và có thể ẩn góp ý. Người góp ý không biết bạn đã báo cáo.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy}
              aria-busy={busy}
              className="press min-h-11 rounded-lg bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60 sm:min-h-0 sm:py-1.5"
            >
              {busy ? 'Đang gửi…' : 'Gửi báo cáo'}
            </button>
            <button
              type="button"
              className={BUTTON_CLASS}
              disabled={busy}
              onClick={() => setReporting(false)}
            >
              Thôi
            </button>
          </div>
        </form>
      )}
      <ProblemAlert problem={problem} />
    </div>
  );
}

function StaffActions({ view }: { view: PeerReviewView }) {
  const { run, busy, problem } = useMutation();
  const moderate = (action: PeerModerationAction) =>
    run(() => sendJson<PeerReviewView>(path(view.id, 'moderation'), 'PUT', { action }));

  return (
    <div className="mt-2 space-y-2">
      {view.report && (
        <p className="text-xs">
          <span className="font-medium">Lý do báo cáo:</span>{' '}
          {view.report.reason ?? <span className="muted">không ghi</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {view.hidden ? (
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={busy}
            onClick={() => moderate('unhide')}
          >
            Hiện lại cho bạn nộp bài
          </button>
        ) : (
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={busy}
            onClick={() => moderate('hide')}
          >
            <span aria-hidden>🙈 </span>Ẩn góp ý
          </button>
        )}
        {view.report?.open && (
          <button
            type="button"
            className={BUTTON_CLASS}
            disabled={busy}
            onClick={() => moderate('dismiss')}
          >
            Giữ lại, đóng báo cáo
          </button>
        )}
      </div>
      <ProblemAlert problem={problem} />
    </div>
  );
}
