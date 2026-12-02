'use client';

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
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { sendJson } from '@/lib/client-api';
import { canSkipAfter, nextReviewText, sessionDoneText } from './spaced-review';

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
      <EmptyState
        icon="done"
        title="Xong buổi ôn hôm nay"
        description={sessionDoneText(score.correct, score.answered)}
        action={
          <ButtonLink href="/dashboard" variant="primary">
            Về bảng điều khiển
          </ButtonLink>
        }
      />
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
          <Button type="button" variant="primary" onClick={next}>
            {index + 1 < cards.length ? 'Thẻ tiếp' : 'Xem kết quả'}
          </Button>
        ) : card.kind === 'quiz' ? (
          <Button
            type="button"
            variant="primary"
            disabled={busy || !isAnswered(card.question, draft)}
            onClick={() =>
              draft !== undefined &&
              send({ kind: 'quiz', answer: typeof draft === 'string' ? draft.trim() : draft })
            }
          >
            {busy ? 'Đang chấm…' : 'Kiểm tra'}
          </Button>
        ) : revealed ? (
          <>
            <Button
              type="button"
              variant="primary"
              disabled={busy}
              onClick={() => send({ kind: 'glossary', remembered: true })}
            >
              Nhớ
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => send({ kind: 'glossary', remembered: false })}
            >
              Quên
            </Button>
          </>
        ) : (
          <Button type="button" variant="primary" onClick={() => setRevealed(true)}>
            Xem nghĩa
          </Button>
        )}
      </div>
    </div>
  );
}
