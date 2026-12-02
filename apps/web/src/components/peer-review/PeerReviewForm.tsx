'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { PEER_NOTE_MAX, PEER_SUMMARY_MAX, type PeerReviewView } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { buildPeerReview } from './peer-review';

const FIELD_CLASS = 'field w-full px-3 py-2 hover:border-brand-500/60';

/** One note per criterion and an overall comment, sent once (learning-hub#142, #261). */
export function PeerReviewForm({
  submissionId,
  rubric,
  onSuccess,
}: {
  submissionId: string;
  rubric: { criterion: string }[];
  onSuccess?: () => void;
}) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const noteRefs = useRef<(HTMLTextAreaElement | null)[]>([]);
  const [notes, setNotes] = useState<string[]>(() => rubric.map(() => ''));
  const [summary, setSummary] = useState('');
  const [error, setError] = useState<{ message: string; field: 'summary' | number } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const built = buildPeerReview(rubric, notes, summary);
    if (!built.ok) {
      setError({ message: built.error, field: built.field });
      if (built.field === 'summary') summaryRef.current?.focus();
      else noteRefs.current[built.field]?.focus();
      return;
    }
    setError(null);
    const result = await run(() =>
      sendJson<PeerReviewView>(
        `/submissions/${encodeURIComponent(submissionId)}/peer-reviews`,
        'POST',
        built.input,
      ),
    );
    if (result.ok) {
      setNotes(rubric.map(() => ''));
      setSummary('');
      onSuccess?.();
    }
  }

  const errorId = `${id}-error`;

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
      {rubric.map((line, i) => {
        const isInvalid = error?.field === i;
        return (
          <div key={line.criterion}>
            <label htmlFor={`${id}-${i}`} className="text-sm font-medium">
              {line.criterion} <span className="muted font-normal">(không bắt buộc)</span>
            </label>
            <textarea
              ref={(el) => {
                noteRefs.current[i] = el;
              }}
              id={`${id}-${i}`}
              rows={2}
              maxLength={PEER_NOTE_MAX}
              value={notes[i] ?? ''}
              onChange={(e) => setNotes(notes.map((n, j) => (j === i ? e.target.value : n)))}
              aria-invalid={isInvalid ? true : undefined}
              aria-describedby={isInvalid ? errorId : undefined}
              className={`mt-1 ${FIELD_CLASS} ${isInvalid ? 'border-danger' : ''}`}
            />
          </div>
        );
      })}
      <div>
        <label htmlFor={`${id}-summary`} className="text-sm font-medium">
          Nhận xét chung
        </label>
        <textarea
          ref={summaryRef}
          id={`${id}-summary`}
          rows={3}
          maxLength={PEER_SUMMARY_MAX}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          aria-invalid={error?.field === 'summary' ? true : undefined}
          aria-describedby={error?.field === 'summary' ? errorId : undefined}
          className={`mt-1 ${FIELD_CLASS} ${error?.field === 'summary' ? 'border-danger' : ''}`}
        />
      </div>
      <p className="muted text-xs">
        Gửi một lần, không sửa được. Bạn nộp bài thấy góp ý nhưng không biết bạn là ai; mentor thì
        biết. Hãy góp ý cụ thể và tử tế.
      </p>
      {error && (
        <p id={errorId} role="alert" className="text-xs text-danger">
          {error.message}
        </p>
      )}
      <Button type="submit" variant="primary" size="sm" disabled={busy} aria-busy={busy}>
        {busy ? 'Đang gửi…' : 'Gửi góp ý'}
      </Button>
      <ProblemAlert problem={problem} />
    </form>
  );
}
