import { Injectable } from '@nestjs/common';
import {
  SPACED_REVIEW_SESSION_SIZE,
  type SpacedReviewAnswerInput,
  type SpacedReviewAnswerResult,
  type SpacedReviewSession,
  type SpacedReviewSummary,
} from '@hub/shared';
import { quizSpecSchema } from '@hub/content';
import { DomainError } from '../../common/errors';
import { Clock } from '../../infrastructure/clock';
import { newId } from '../../infrastructure/ids';
import { cardKey, gradeQuestion, glossaryCandidates, quizCandidates, toCardView } from './cards';
import { interleave, nextReview, planSession, vietnamDay } from './schedule';
import { SpacedReviewRepository } from './spaced-review.repository';

/**
 * "Ôn tập 5 phút" (learning-hub#141). Cards are created lazily when the member
 * opens the session; the dashboard summary only counts. Answers move a card along the
 * schedule in schedule.ts and are never counted on the leaderboard.
 */
@Injectable()
export class SpacedReviewService {
  constructor(
    private readonly repo: SpacedReviewRepository,
    private readonly clock: Clock,
  ) {}

  /** Dashboard widget: how many cards are due today. Writes nothing. */
  async summary(userId: string): Promise<SpacedReviewSummary> {
    if (!(await this.repo.enabled(userId))) return { enabled: false, dueCount: 0 };
    const { plan } = await this.plan(userId);
    return { enabled: true, dueCount: plan.dueCount };
  }

  /** Today's session: creates the new cards it needs, then returns at most 10 due cards. */
  async session(userId: string): Promise<SpacedReviewSession> {
    if (!(await this.repo.enabled(userId))) return { enabled: false, dueCount: 0, cards: [] };
    const { plan, candidates, existing, today } = await this.plan(userId);

    const ids = new Map(existing.map((card) => [card.key, card.id]));
    if (plan.create.length > 0) {
      const created = plan.create.map((key) => {
        const { sourceKind, sourceId, sourceKey } = candidates.get(key)!;
        return { id: newId(), sourceKind, sourceId, sourceKey };
      });
      await this.repo.createCards(userId, created, today);
      // Read the ids back: a card another tab created at the same moment keeps that tab's id.
      for (const card of await this.repo.cards(userId)) {
        ids.set(cardKey(card.sourceKind, card.sourceId, card.sourceKey), card.id);
      }
    }

    return {
      enabled: true,
      dueCount: plan.dueCount,
      cards: plan.session.map((key) => toCardView(ids.get(key)!, candidates.get(key)!)),
    };
  }

  /** Grades one due card and schedules the next review: right → 1, 3, 7, 21 days; wrong → 1 day. */
  async answer(
    userId: string,
    cardId: string,
    input: SpacedReviewAnswerInput,
  ): Promise<SpacedReviewAnswerResult> {
    const card = await this.repo.card(userId, cardId);
    if (!card) throw DomainError.notFound('Review card');
    if (card.sourceKind !== input.kind) {
      throw new DomainError('VALIDATION_FAILED', 422, `This is a ${card.sourceKind} card`);
    }
    const today = vietnamDay(this.clock.now());
    if (card.dueOn > today) throw DomainError.conflict('This card is not due yet');

    let correct: boolean;
    let quiz: SpacedReviewAnswerResult['quiz'];
    if (input.kind === 'glossary') {
      correct = input.remembered;
    } else {
      const question = await this.quizQuestion(card.sourceId, card.sourceKey);
      if (!question) throw DomainError.notFound('Quiz question');
      const grade = gradeQuestion(question, input.answer);
      correct = grade.correct;
      quiz = { correctAnswer: grade.correctAnswer, explanation: grade.explanation };
    }

    const next = nextReview(card.step, correct, today);
    const saved = await this.repo.saveAnswer(userId, cardId, today, {
      step: next.step,
      dueOn: next.dueOn,
      correct,
      at: this.clock.now(),
    });
    if (!saved) throw DomainError.conflict('This card was already answered today');
    return { correct, nextDueOn: next.dueOn, intervalDays: next.intervalDays, quiz };
  }

  async settings(userId: string): Promise<{ enabled: boolean }> {
    return { enabled: await this.repo.enabled(userId) };
  }

  async setEnabled(userId: string, enabled: boolean): Promise<{ enabled: boolean }> {
    await this.repo.setEnabled(userId, enabled);
    return { enabled };
  }

  private async plan(userId: string) {
    const [lessons, quizzes, stored] = await Promise.all([
      this.repo.completedLessons(userId),
      this.repo.completedQuizzes(userId),
      this.repo.cards(userId),
    ]);
    const tracks = await this.repo.glossaries([...new Set(lessons.map((l) => l.trackId))]);
    const ordered = interleave(glossaryCandidates(lessons, tracks), quizCandidates(quizzes));
    const candidates = new Map(ordered.map((c) => [c.key, c]));
    const existing = stored.map((card) => ({
      ...card,
      key: cardKey(card.sourceKind, card.sourceId, card.sourceKey),
    }));
    const today = vietnamDay(this.clock.now());
    const plan = planSession(existing, [...candidates.keys()], today, SPACED_REVIEW_SESSION_SIZE);
    return { plan, candidates, existing, today };
  }

  private async quizQuestion(exerciseId: string, questionId: string) {
    const quiz = await this.repo.activeQuiz(exerciseId);
    const spec = quiz ? quizSpecSchema.safeParse(quiz.spec) : null;
    if (!spec?.success) return null;
    return spec.data.questions.find((q) => q.id === questionId) ?? null;
  }
}
