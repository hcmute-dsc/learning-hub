'use client';

import { useId, useState, type FormEvent } from 'react';
import { QA_BODY_MAX, QA_TITLE_MAX, type QaTargetInput } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { bodyError, titleError } from './qa-format';

const FIELD =
  'w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm transition-colors hover:border-brand-500/60 focus:border-brand-500';
const BUTTON =
  'press min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:py-2';
const HINT = 'Hỗ trợ Markdown. Mọi thành viên đều đọc được, đừng ghi thông tin cá nhân.';

/** "Đặt câu hỏi": optional title and a Markdown body. The refreshed page shows it. */
export function AskForm({ target }: { target: QaTargetInput }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = titleError(title) ?? bodyError(body);
    setError(found);
    if (found) return;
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
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <label htmlFor={`${id}-title`} className="block text-sm font-medium">
        Tiêu đề <span className="muted font-normal">(không bắt buộc)</span>
      </label>
      <input
        id={`${id}-title`}
        maxLength={QA_TITLE_MAX}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className={FIELD}
      />
      <label htmlFor={`${id}-body`} className="block text-sm font-medium">
        Câu hỏi của bạn
      </label>
      <textarea
        id={`${id}-body`}
        rows={4}
        maxLength={QA_BODY_MAX}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-hint`}
        placeholder="Bạn vướng ở đâu? Đã thử những gì?"
        className={FIELD}
      />
      <Footer id={id} busy={busy} label="Đặt câu hỏi" error={error} />
      <ProblemAlert problem={problem} />
    </form>
  );
}

/** "Trả lời" under one question; folded until the member opens it. */
export function AnswerForm({ questionId }: { questionId: string }) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = bodyError(body);
    setError(found);
    if (found) return;
    const result = await run(() =>
      sendJson<{ id: string }>(`/qa/questions/${encodeURIComponent(questionId)}/answers`, 'POST', {
        body: body.trim(),
      }),
    );
    if (result.ok) setBody('');
  }

  return (
    <details>
      <summary className="press cursor-pointer text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
        Trả lời
      </summary>
      <form onSubmit={submit} noValidate className="mt-2 space-y-2">
        <label htmlFor={`${id}-body`} className="sr-only">
          Câu trả lời
        </label>
        <textarea
          id={`${id}-body`}
          rows={3}
          maxLength={QA_BODY_MAX}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          className={FIELD}
        />
        <Footer id={id} busy={busy} label="Gửi trả lời" error={error} />
        <ProblemAlert problem={problem} />
      </form>
    </details>
  );
}

/**
 * One small action on a post: resolve or reopen a question, mark an answer helpful,
 * hide or show again (staff). The API checks who may do it.
 */
export function QaAction({
  path,
  body,
  label,
  confirmText,
}: {
  path: string;
  body: Record<string, boolean>;
  label: string;
  /** asked before hiding, since members stop seeing the post */
  confirmText?: string;
}) {
  const { run, busy, problem } = useMutation();

  async function click() {
    if (confirmText && !window.confirm(confirmText)) return;
    await run(() => sendJson<void>(path, 'PATCH', body));
  }

  return (
    <span>
      <button
        type="button"
        onClick={click}
        disabled={busy}
        aria-busy={busy}
        className="press min-h-11 text-xs text-brand-700 hover:underline disabled:opacity-60 sm:min-h-0 dark:text-brand-300"
      >
        {label}
      </button>
      <ProblemAlert problem={problem} />
    </span>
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
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-hint`} className="muted text-xs">
          {HINT}
        </p>
        <button type="submit" disabled={busy} aria-busy={busy} className={BUTTON}>
          {busy ? 'Đang gửi…' : label}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </>
  );
}
