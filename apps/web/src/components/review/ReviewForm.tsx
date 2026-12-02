'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import {
  REVIEW_OUTCOMES,
  REVIEW_SUMMARY_MAX,
  type CompleteReviewInput,
  type CompletedReview,
  type ReviewOutcome,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';
import { REVIEW_OUTCOME_LABEL } from '@/lib/labels';
import { useMutation } from '@/lib/use-mutation';
import {
  emptyScores,
  firstReviewErrorTarget,
  liveTotal,
  parseScore,
  scoresToSend,
  validateReview,
  type ScoreDraft,
} from './review-form';

const FIELD_CLASS = 'field w-full px-3 py-2 hover:border-brand-500/60';

const OUTCOME_HINT: Record<ReviewOutcome, string> = {
  approved: 'Bài đạt yêu cầu, thành viên hoàn thành bài tập.',
  changes_requested: 'Thành viên cần sửa theo nhận xét rồi nộp lại.',
};

/**
 * The mentor's review: a score per criterion (0..weight) with live total, summary,
 * outcome and optional praise (#156, #261, #278), sent with POST /reviews/:id/complete.
 */
export function ReviewForm({
  reviewId,
  rubric,
}: {
  reviewId: string;
  rubric: { criterion: string; weight: number }[];
}) {
  const { run, busy, problem, setProblem } = useMutation();
  const fieldId = useId();
  const scoreRefs = useRef<(HTMLInputElement | null)[]>([]);
  const summaryRef = useRef<HTMLTextAreaElement>(null);
  const outcomeRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<ScoreDraft>(() => emptyScores(rubric));
  const [summary, setSummary] = useState('');
  const [outcome, setOutcome] = useState<ReviewOutcome | null>(null);
  const [praised, setPraised] = useState(false);
  const [errors, setErrors] = useState<ReturnType<typeof validateReview>>({});
  const [submitted, setSubmitted] = useState(false);
  const total = liveTotal(rubric, draft);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSubmitted(false);
    const found = validateReview({ rubric, draft, outcome, summary });
    setErrors(found);
    if (Object.keys(found).length > 0 || !outcome) {
      const target = firstReviewErrorTarget(rubric, draft, found);
      if (target?.kind === 'score') scoreRefs.current[target.index]?.focus();
      else if (target?.kind === 'summary') summaryRef.current?.focus();
      else if (target?.kind === 'outcome') outcomeRef.current?.focus();
      return;
    }

    const body: CompleteReviewInput = {
      outcome,
      summaryMd: summary.trim(),
      ...(rubric.length ? { rubricScores: scoresToSend(rubric, draft) } : {}),
      // Praise goes with "Đạt" only (learning-hub#156); the API refuses it otherwise.
      praised: outcome === 'approved' && praised,
    };
    const result = await run(() =>
      sendJson<CompletedReview>(`/reviews/${encodeURIComponent(reviewId)}/complete`, 'POST', body),
    );
    if (result.ok) setSubmitted(true);
  }

  const summaryId = `${fieldId}-summary`;
  const scoresErrId = `${fieldId}-scores-error`;
  const summaryErrId = `${fieldId}-summary-error`;
  const outcomeErrId = `${fieldId}-outcome-error`;

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {rubric.length > 0 && (
        <fieldset aria-describedby={errors.scores ? scoresErrId : undefined}>
          <legend className="text-sm font-semibold">Chấm theo tiêu chí</legend>
          <ul className="mt-2 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
            {rubric.map((row, index) => {
              const inputId = `${fieldId}-score-${index}`;
              const text = draft[row.criterion] ?? '';
              const invalid =
                (text !== '' && parseScore(text, row.weight) === null) ||
                (Boolean(errors.scores) && parseScore(text, row.weight) === null);
              return (
                <li key={row.criterion} className="flex items-center gap-3 px-3 py-2">
                  <label htmlFor={inputId} className="min-w-0 flex-1 text-sm">
                    {row.criterion}
                  </label>
                  <input
                    ref={(el) => {
                      scoreRefs.current[index] = el;
                    }}
                    id={inputId}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={row.weight}
                    step={1}
                    value={text}
                    onChange={(e) => setDraft({ ...draft, [row.criterion]: e.target.value })}
                    aria-invalid={invalid}
                    aria-describedby={invalid && errors.scores ? scoresErrId : undefined}
                    className={`field w-20 px-2 py-1 text-right font-mono tabular-nums ${
                      invalid ? 'border-danger' : ''
                    }`}
                  />
                  <span className="muted w-10 shrink-0 font-mono text-xs tabular-nums">
                    /{row.weight}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 flex items-baseline justify-between text-sm" aria-live="polite">
            <span className="muted">Tổng điểm</span>
            <span className="font-mono text-lg font-bold tabular-nums">{total.total}/100</span>
          </p>
          {errors.scores && <FieldError id={scoresErrId}>{errors.scores}</FieldError>}
        </fieldset>
      )}

      <div>
        <label htmlFor={summaryId} className="block text-sm font-semibold">
          Nhận xét <span className="muted font-normal">(có thể bọc code trong dấu ```)</span>
        </label>
        <textarea
          ref={summaryRef}
          id={summaryId}
          rows={8}
          maxLength={REVIEW_SUMMARY_MAX}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Điểm tốt, điều cần sửa, gợi ý tài liệu…"
          aria-invalid={!!errors.summary}
          aria-describedby={errors.summary ? summaryErrId : undefined}
          className={`${FIELD_CLASS} mt-1.5 ${errors.summary ? 'border-danger' : ''}`}
        />
        <p className="muted mt-1 text-right text-xs tabular-nums">
          {summary.length}/{REVIEW_SUMMARY_MAX}
        </p>
        {errors.summary && <FieldError id={summaryErrId}>{errors.summary}</FieldError>}
      </div>

      <fieldset aria-describedby={errors.outcome ? outcomeErrId : undefined}>
        <legend className="text-sm font-semibold">Kết quả</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {REVIEW_OUTCOMES.map((value, index) => (
            <label
              key={value}
              className={`flex cursor-pointer gap-2 rounded-lg border p-3 text-sm transition-colors ${
                outcome === value
                  ? 'border-brand-500 bg-brand-soft'
                  : 'border-[var(--border)] hover:border-brand-500/60'
              }`}
            >
              <input
                ref={index === 0 ? outcomeRef : undefined}
                type="radio"
                name={`${fieldId}-outcome`}
                value={value}
                checked={outcome === value}
                onChange={() => setOutcome(value)}
                className="mt-0.5"
              />
              <span>
                <span className="font-semibold">
                  <span aria-hidden>{REVIEW_OUTCOME_LABEL[value].icon} </span>
                  {REVIEW_OUTCOME_LABEL[value].text}
                </span>
                <span className="muted block text-xs">{OUTCOME_HINT[value]}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.outcome && <FieldError id={outcomeErrId}>{errors.outcome}</FieldError>}
        {outcome === 'approved' && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={praised}
              onChange={(e) => setPraised(e.target.checked)}
              className="mt-1"
            />
            <span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <Icon name="praise" size="sm" className="text-warning" />
                Khen bài này
              </span>
              <span className="muted block text-xs">
                Cho bài làm tốt. Thành viên thấy nhãn “Mentor khen”, bản tin tuần nêu tên bài nếu
                thành viên bật bảng xếp hạng. Bỏ khen được sau.
              </span>
            </span>
          </label>
        )}
      </fieldset>

      <Button type="submit" variant="primary" block disabled={busy} aria-busy={busy}>
        {busy ? 'Đang gửi…' : 'Hoàn thành review'}
      </Button>
      <div aria-live="polite">
        {submitted && <Alert tone="success">Đã gửi kết quả review.</Alert>}
      </div>
      <ProblemAlert problem={problem} />
    </form>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="mt-1 flex items-center gap-1.5 text-sm text-danger">
      <Icon name="error" size="sm" />
      <span>{children}</span>
    </p>
  );
}
