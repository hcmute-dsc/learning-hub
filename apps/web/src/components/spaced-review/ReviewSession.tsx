'use client';

import Link from 'next/link';
import { useState } from 'react';
import type {
  ProblemDetails,
  SpacedReviewAnswerInput,
  SpacedReviewAnswerResult,
  SpacedReviewCardView,
} from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { QuizQuestion } from '@/components/exercise/QuizQuestion';
import { isAnswered, type QuizDraft } from '@/components/exercise/quiz-answers';
import { sendJson } from '@/lib/client-api';
import { canSkipAfter, nextReviewText, sessionDoneText } from './spaced-review';

const PRIMARY =
  'press rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60';
const SECONDARY =
  'press rounded-lg border-2 border-brand-600 px-4 py-2 font-semibold text-brand-700 hover:bg-brand-500/10 disabled:cursor-not-allowed disabled:opacity-60';

/**
 * Today's cards one at a time (learning-hub#141). A term: think of its meaning, "Xem nghĩa",
 * then grade yourself "Nhớ" / "Quên". A quiz question: answer, the server grades it. The
 * page is not refreshed between cards (no useMutation): the answer result stays on screen.
 */
export function ReviewSession({ cards }: { cards: SpacedReviewCardView[] }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState<QuizDraft[string] | undefined>(undefined);
  const [result, setResult] = useState<SpacedReviewAnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ProblemDetails | null>(null);
  const [score, setScore] = useState({ correct: 0, answered: 0 });

  if (index >= cards.length) {
    return (
      <div className="surface rounded-2xl p-5 text-center sm:p-6">
        <p className="text-4xl" aria-hidden>
          🎉
        </p>
        <p className="mt-2 text-lg font-semibold">Xong buổi ôn hôm nay</p>
        <p className="muted mt-1 text-sm">{sessionDoneText(score.correct, score.answered)}</p>
        <Link href="/dashboard" className={`${PRIMARY} mt-4 inline-block`}>
          Về bảng điều khiển
        </Link>
      </div>
    );
  }

  const card = cards[index];

  async function send(input: SpacedReviewAnswerInput) {
    setBusy(true);
    setProblem(null);
    const res = await sendJson<SpacedReviewAnswerResult>(
      `/me/spaced-review/cards/${encodeURIComponent(card.id)}/answer`,
      'POST',
      input,
    );
    setBusy(false);
    if (!res.ok) return setProblem(res.problem);
    setResult(res.data);
    setScore((s) => ({
      correct: s.correct + (res.data.correct ? 1 : 0),
      answered: s.answered + 1,
    }));
  }

  function next() {
    setIndex(index + 1);
    setRevealed(false);
    setDraft(undefined);
    setResult(null);
    setProblem(null);
  }

  return (
    <div className="space-y-4">
      <p className="muted text-sm tabular-nums">
        Thẻ {index + 1}/{cards.length} · {card.track.title}
        {card.kind === 'quiz' && ` · ${card.exercise.title}`}
      </p>

      {card.kind === 'glossary' ? (
        <div className="surface rounded-2xl p-5 sm:p-6">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Thuật ngữ</p>
          <p className="mt-1 text-2xl font-bold">{card.term.term}</p>
          {card.term.expansion && <p className="muted text-sm">{card.term.expansion}</p>}
          {revealed ? (
            <div className="mt-4 space-y-1 border-t border-[var(--border)] pt-4">
              {card.term.literal && <p className="muted text-sm">Nghĩa đen: {card.term.literal}</p>}
              <p>{card.term.meaning}</p>
              {card.term.example && <p className="muted text-sm">Ví dụ: {card.term.example}</p>}
            </div>
          ) : (
            <p className="muted mt-4 text-sm">Nhớ lại nghĩa của từ này, rồi bấm Xem nghĩa.</p>
          )}
        </div>
      ) : (
        <QuizQuestion
          question={card.question}
          number={1}
          value={draft}
          onChange={setDraft}
          feedback={
            result?.quiz
              ? {
                  id: card.question.id,
                  correct: result.correct,
                  correctAnswer: result.quiz.correctAnswer,
                  explanation: result.quiz.explanation,
                }
              : null
          }
        />
      )}

      <div aria-live="polite">
        {result && (
          <p className="text-sm">
            <span className="font-semibold">{result.correct ? 'Đúng rồi.' : 'Chưa nhớ.'}</span>{' '}
            {nextReviewText(result)}
          </p>
        )}
      </div>
      <ProblemAlert problem={problem} />

      <div className="flex flex-wrap gap-3">
        {result || canSkipAfter(problem) ? (
          <button type="button" onClick={next} className={PRIMARY}>
            {index + 1 < cards.length ? 'Thẻ tiếp' : 'Xem kết quả'}
          </button>
        ) : card.kind === 'quiz' ? (
          <button
            type="button"
            disabled={busy || !isAnswered(card.question, draft)}
            onClick={() =>
              draft !== undefined &&
              send({ kind: 'quiz', answer: typeof draft === 'string' ? draft.trim() : draft })
            }
            className={PRIMARY}
          >
            {busy ? 'Đang chấm…' : 'Kiểm tra'}
          </button>
        ) : revealed ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => send({ kind: 'glossary', remembered: true })}
              className={PRIMARY}
            >
              Nhớ
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => send({ kind: 'glossary', remembered: false })}
              className={SECONDARY}
            >
              Quên
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setRevealed(true)} className={PRIMARY}>
            Xem nghĩa
          </button>
        )}
      </div>
    </div>
  );
}
