'use client';

import { useId, useState, type FormEvent } from 'react';
import { PEER_NOTE_MAX, PEER_SUMMARY_MAX, type PeerReviewView } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { buildPeerReview } from './peer-review';

const FIELD_CLASS =
  'w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm transition-colors hover:border-brand-500/60 focus:border-brand-500';

/** One note per rubric line and an overall comment, sent once (learning-hub#142). */
export function PeerReviewForm({
  submissionId,
  rubric,
}: {
  submissionId: string;
  rubric: { criterion: string }[];
}) {
  const { run, busy, problem } = useMutation();
  const id = useId();
  const [notes, setNotes] = useState<string[]>(() => rubric.map(() => ''));
  const [summary, setSummary] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const built = buildPeerReview(rubric, notes, summary);
    setError(built.ok ? null : built.error);
    if (!built.ok) return;
    // The refreshed page offers the next submission, so the form starts empty again.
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
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-3">
      {rubric.map((line, i) => (
        <div key={line.criterion}>
          <label htmlFor={`${id}-${i}`} className="text-sm font-medium">
            {line.criterion} <span className="muted font-normal">(không bắt buộc)</span>
          </label>
          <textarea
            id={`${id}-${i}`}
            rows={2}
            maxLength={PEER_NOTE_MAX}
            value={notes[i] ?? ''}
            onChange={(e) => setNotes(notes.map((n, j) => (j === i ? e.target.value : n)))}
            className={`mt-1 ${FIELD_CLASS}`}
          />
        </div>
      ))}
      <div>
        <label htmlFor={`${id}-summary`} className="text-sm font-medium">
          Nhận xét chung
        </label>
        <textarea
          id={`${id}-summary`}
          rows={3}
          maxLength={PEER_SUMMARY_MAX}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          aria-invalid={error ? true : undefined}
          className={`mt-1 ${FIELD_CLASS}`}
        />
      </div>
      <p className="muted text-xs">
        Gửi một lần, không sửa được. Bạn nộp bài thấy góp ý nhưng không biết bạn là ai; mentor thì
        biết. Hãy góp ý cụ thể và tử tế.
      </p>
      {error && <p className="text-xs text-red-700 dark:text-red-300">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="press min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 sm:py-2"
      >
        {busy ? 'Đang gửi…' : 'Gửi góp ý'}
      </button>
      <ProblemAlert problem={problem} />
    </form>
  );
}
