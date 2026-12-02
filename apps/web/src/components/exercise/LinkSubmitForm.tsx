'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { linkSubmissionSchema, type LinkSubmissionInput, type SubmissionView } from '@hub/shared';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { controlClass } from '@/components/ui/form-field';
import { sendJson } from '@/lib/client-api';
import { SUBMISSION_STATUS_LABEL } from '@/lib/labels';
import { useMutation } from '@/lib/use-mutation';
import { submissionNextStep } from './exercise-status';
import { ProblemAlert } from './ProblemAlert';

/**
 * Submit a link (code and project exercises): POST /exercises/:id/submissions (#249).
 *
 * FRONTEND-DESIGN §7: one `Idempotency-Key` per submit attempt. A retry of the same
 * attempt (same URL and note, e.g. after a network error) reuses the key, so the API
 * never records the submission twice. Editing the form starts a new attempt.
 */
export function LinkSubmitForm({
  exerciseId,
  urlLabel,
  urlPlaceholder,
  urlHint = 'Repo phải public. Dán link repo hoặc PR.',
}: {
  exerciseId: string;
  urlLabel: string;
  urlPlaceholder: string;
  urlHint?: string;
}) {
  const { run, busy, problem, setProblem } = useMutation();
  const fieldId = useId();
  const urlRef = useRef<HTMLInputElement>(null);
  const attemptKey = useRef<string | null>(null);
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmissionView | null>(null);

  function edit(setter: (value: string) => void, value: string) {
    setter(value);
    attemptKey.current = null;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSubmitted(null);

    // Same Zod schema as the API, so the member sees the error before sending.
    const parsed = linkSubmissionSchema.safeParse({ url, note: note.trim() || undefined });
    if (!parsed.success) {
      setUrlError('Hãy nhập một đường dẫn đầy đủ, bắt đầu bằng https://');
      urlRef.current?.focus();
      return;
    }
    setUrlError(null);

    const key = (attemptKey.current ??= crypto.randomUUID());
    const body: LinkSubmissionInput = parsed.data;
    const result = await run(() =>
      sendJson<SubmissionView>(
        `/exercises/${encodeURIComponent(exerciseId)}/submissions`,
        'POST',
        body,
        { 'Idempotency-Key': key },
      ),
    );
    if (!result.ok) return;
    attemptKey.current = null;
    setSubmitted(result.data);
    setUrl('');
    setNote('');
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormField
        id={`${fieldId}-url`}
        label={urlLabel}
        hint={urlHint}
        error={urlError ?? undefined}
      >
        {(a11y) => (
          <input
            {...a11y}
            ref={urlRef}
            type="url"
            inputMode="url"
            required
            maxLength={500}
            value={url}
            onChange={(e) => edit(setUrl, e.target.value)}
            placeholder={urlPlaceholder}
            className={`${controlClass(urlError !== null)} font-mono`}
          />
        )}
      </FormField>

      <FormField id={`${fieldId}-note`} label="Ghi chú cho mentor (không bắt buộc)">
        {(a11y) => (
          <textarea
            {...a11y}
            rows={3}
            maxLength={2000}
            value={note}
            onChange={(e) => edit(setNote, e.target.value)}
            className={controlClass()}
          />
        )}
      </FormField>

      <Button
        type="submit"
        variant="primary"
        disabled={busy}
        aria-busy={busy}
        className="w-full sm:w-auto"
      >
        {busy ? 'Đang nộp…' : 'Nộp bài'}
      </Button>

      <div aria-live="polite">
        {submitted && (
          <Alert
            tone="success"
            title={`Đã nộp lần thứ ${submitted.attempt} · ${SUBMISSION_STATUS_LABEL[submitted.status]}`}
          >
            <p>{submissionNextStep(submitted.status)}</p>
          </Alert>
        )}
      </div>
      <ProblemAlert problem={problem} />
    </form>
  );
}
