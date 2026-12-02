'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { QA_BODY_MAX, QA_REPORT_REASON_MAX, QA_TITLE_MAX, type QaTargetInput } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { MarkdownHelpDialog } from './MarkdownHelpDialog';
import { bodyError, titleError } from './qa-format';

const FIELD = 'field w-full px-3 py-2 hover:border-brand-500/60';
const HINT =
  'Bọc code trong dấu ``` để giữ định dạng. Mọi thành viên đều đọc được, đừng ghi thông tin cá nhân.';

/** "Đặt câu hỏi": optional title and body (#261, #278). Refreshed page shows the new question. */
export function AskForm({ target }: { target: QaTargetInput }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [titleErr, setTitleErr] = useState<string | null>(null);
  const [bodyErr, setBodyErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSent(false);
    const tErr = titleError(title);
    const bErr = bodyError(body);
    setTitleErr(tErr);
    setBodyErr(bErr);
    if (tErr) {
      titleRef.current?.focus();
      return;
    }
    if (bErr) {
      bodyRef.current?.focus();
      return;
    }
    const result = await run(() =>
      sendJson<{ id: string }>('/qa/questions', 'POST', {
        target,
        ...(title.trim() ? { title: title.trim() } : {}),
        body: body.trim(),
      }),
    );
    if (result.ok) {
      setTitle('');
      setBody('');
      setSent(true);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <label htmlFor={`${id}-title`} className="block text-sm font-medium">
        Tiêu đề <span className="muted font-normal">(không bắt buộc)</span>
      </label>
      <input
        ref={titleRef}
        id={`${id}-title`}
        maxLength={QA_TITLE_MAX}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setSent(false);
        }}
        aria-invalid={titleErr ? true : undefined}
        aria-describedby={titleErr ? `${id}-title-error` : undefined}
        className={`${FIELD} ${titleErr ? 'border-danger' : ''}`}
      />
      {titleErr && (
        <p id={`${id}-title-error`} role="alert" className="text-xs text-danger">
          {titleErr}
        </p>
      )}
      <label htmlFor={`${id}-body`} className="block text-sm font-medium">
        Câu hỏi của bạn
      </label>
      <textarea
        ref={bodyRef}
        id={`${id}-body`}
        rows={4}
        maxLength={QA_BODY_MAX}
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
          setSent(false);
        }}
        aria-invalid={bodyErr ? true : undefined}
        aria-describedby={bodyErr ? `${id}-error ${id}-hint` : `${id}-hint`}
        placeholder="Bạn vướng ở đâu? Đã thử những gì?"
        className={`${FIELD} ${bodyErr ? 'border-danger' : ''}`}
      />
      <Footer id={id} busy={busy} label="Đặt câu hỏi" error={bodyErr} />
      <div aria-live="polite">{sent && <Alert tone="success">Đã gửi câu hỏi.</Alert>}</div>
      <ProblemAlert problem={problem} />
    </form>
  );
}

/** "Trả lời" under one question; folded until the member opens it (#261, #278). */
export function AnswerForm({ questionId }: { questionId: string }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSent(false);
    const found = bodyError(body);
    setError(found);
    if (found) {
      bodyRef.current?.focus();
      return;
    }
    const result = await run(() =>
      sendJson<{ id: string }>(`/qa/questions/${encodeURIComponent(questionId)}/answers`, 'POST', {
        body: body.trim(),
      }),
    );
    if (result.ok) {
      setBody('');
      setSent(true);
    }
  }

  return (
    <details>
      <summary className="press cursor-pointer text-sm font-medium text-brand hover:underline">
        Trả lời
      </summary>
      <form onSubmit={submit} noValidate className="mt-2 space-y-2">
        <label htmlFor={`${id}-body`} className="sr-only">
          Câu trả lời
        </label>
        <textarea
          ref={bodyRef}
          id={`${id}-body`}
          rows={3}
          maxLength={QA_BODY_MAX}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            setSent(false);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error ${id}-hint` : `${id}-hint`}
          className={`${FIELD} ${error ? 'border-danger' : ''}`}
        />
        <Footer id={id} busy={busy} label="Gửi trả lời" error={error} />
        <div aria-live="polite">{sent && <Alert tone="success">Đã gửi trả lời.</Alert>}</div>
        <ProblemAlert problem={problem} />
      </form>
    </details>
  );
}

/**
 * One small action on a post: resolve or reopen a question, mark an answer helpful,
 * hide or show again, dismiss reports (staff). Uses ConfirmDialog when `confirmText` is set (#277).
 */
export function QaAction({
  path,
  body,
  label,
  confirmText,
  method = 'PATCH',
}: {
  path: string;
  body: Record<string, boolean | string>;
  label: string;
  /** asked before hiding, since members stop seeing the post */
  confirmText?: string;
  method?: 'PATCH' | 'POST';
}) {
  const { run, busy, problem } = useMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function execute() {
    setConfirmOpen(false);
    await run(() => sendJson<void>(path, method, body));
  }

  function click() {
    if (confirmText) {
      setConfirmOpen(true);
      return;
    }
    void execute();
  }

  return (
    <span>
      <button
        type="button"
        onClick={click}
        disabled={busy}
        aria-busy={busy}
        className="press min-h-11 text-xs text-brand hover:underline disabled:opacity-60 sm:min-h-0"
      >
        {label}
      </button>
      {confirmText && (
        <ConfirmDialog
          open={confirmOpen}
          title={label}
          confirmLabel={label}
          danger
          busy={busy}
          onConfirm={execute}
          onCancel={() => setConfirmOpen(false)}
        >
          <p>{confirmText}</p>
        </ConfirmDialog>
      )}
      <ProblemAlert problem={problem} />
    </span>
  );
}

/**
 * "Báo vi phạm" under someone else's post (#265): folded, with a short optional reason.
 * Mentors and admins see the report on /admin/qa; the author is not told who reported.
 */
export function ReportForm({ path }: { path: string }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [reason, setReason] = useState('');
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSent(false);
    const result = await run(() =>
      sendJson<{ id: string }>(path, 'POST', reason.trim() ? { reason: reason.trim() } : {}),
    );
    if (result.ok) {
      setReason('');
      setSent(true);
    }
  }

  return (
    <details className="text-xs">
      <summary className="press muted min-h-11 cursor-pointer hover:underline sm:min-h-0">
        Báo vi phạm
      </summary>
      <form onSubmit={submit} className="mt-2 space-y-2">
        <label htmlFor={`${id}-reason`} className="block font-medium">
          Vì sao bài này không phù hợp? <span className="muted font-normal">(không bắt buộc)</span>
        </label>
        <input
          id={`${id}-reason`}
          maxLength={QA_REPORT_REASON_MAX}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ví dụ: lời lẽ xúc phạm, quảng cáo, chép lời giải"
          className={FIELD}
        />
        <p className="muted">
          Mentor sẽ xem và ẩn bài nếu cần. Người viết không biết ai đã báo vi phạm.
        </p>
        <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
          {busy ? 'Đang gửi…' : 'Gửi báo vi phạm'}
        </Button>
        <div aria-live="polite">
          {sent && <Alert tone="success">Đã gửi báo vi phạm cho mentor.</Alert>}
        </div>
        <ProblemAlert problem={problem} />
      </form>
    </details>
  );
}

function Footer({
  id,
  busy,
  label,
  error,
}: {
  id: string;
  busy: boolean;
  label: string;
  error: string | null;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-hint`} className="muted text-xs">
          {HINT}{' '}
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-2 sm:min-h-0"
          >
            Cách viết
          </button>
        </p>
        <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
          {busy ? 'Đang gửi…' : label}
        </Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <MarkdownHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}
