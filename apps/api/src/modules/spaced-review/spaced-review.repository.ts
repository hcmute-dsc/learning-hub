import { Injectable } from '@nestjs/common';
import type { SpacedReviewKind } from '@hub/shared';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { CompletedLessonRow, CompletedQuizRow, GlossaryTrackRow } from './cards';
import { dateOf, dayOf, vietnamDay } from './schedule';

export interface StoredCard {
  id: string;
  sourceKind: SpacedReviewKind;
  sourceId: string;
  sourceKey: string;
  step: number;
  /** YYYY-MM-DD, Vietnam day */
  dueOn: string;
  /** Vietnam day of the last answer, null before the first one */
  reviewedOn: string | null;
}

export interface NewCard {
  id: string;
  sourceKind: SpacedReviewKind;
  sourceId: string;
  sourceKey: string;
}

/** Only content members can still see: active track, module, lesson or exercise. */
const ACTIVE_MODULE = { status: 'active', track: { status: 'active' } } as const;

/**
 * Reads and writes of "Ôn tập 5 phút" (learning-hub#141). Reads the catalog and the member's
 * progress directly (like the leaderboard) and owns `review_cards` and `review_settings`.
 */
@Injectable()
export class SpacedReviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** No row means on (the default). */
  async enabled(userId: string): Promise<boolean> {
    const row = await this.prisma.reviewSetting.findUnique({ where: { userId } });
    return row?.enabled ?? true;
  }

  async setEnabled(userId: string, enabled: boolean): Promise<void> {
    await this.prisma.reviewSetting.upsert({
      where: { userId },
      create: { userId, enabled },
      update: { enabled },
    });
  }

  /** Lessons the member completed, in reading order, with their `terms:`. */
  async completedLessons(userId: string): Promise<CompletedLessonRow[]> {
    const rows = await this.prisma.lessonProgress.findMany({
      where: { userId, status: 'completed', lesson: { status: 'active', module: ACTIVE_MODULE } },
      select: { lesson: { select: { terms: true, module: { select: { trackId: true } } } } },
      orderBy: [
        { lesson: { module: { track: { position: 'asc' } } } },
        { lesson: { module: { position: 'asc' } } },
        { lesson: { position: 'asc' } },
      ],
    });
    return rows.map((r) => ({ trackId: r.lesson.module.trackId, terms: r.lesson.terms }));
  }

  async glossaries(trackIds: string[]): Promise<GlossaryTrackRow[]> {
    if (trackIds.length === 0) return [];
    return this.prisma.track.findMany({
      where: { id: { in: trackIds }, status: 'active' },
      select: { id: true, slug: true, title: true, glossary: true },
    });
  }

  /**
   * Quizzes the member completed, by the rule of exercise-state.ts: a submission `approved`,
   * or `passed` when the quiz needs no review.
   */
  async completedQuizzes(userId: string): Promise<CompletedQuizRow[]> {
    const rows = await this.prisma.exercise.findMany({
      where: {
        type: 'quiz',
        status: 'active',
        module: ACTIVE_MODULE,
        OR: [
          { submissions: { some: { userId, status: 'approved' } } },
          { requiresReview: false, submissions: { some: { userId, status: 'passed' } } },
        ],
      },
      select: {
        id: true,
        title: true,
        spec: true,
        module: { select: { track: { select: { slug: true, title: true } } } },
      },
      orderBy: [
        { module: { track: { position: 'asc' } } },
        { module: { position: 'asc' } },
        { position: 'asc' },
      ],
    });
    return rows.map((r) => ({ id: r.id, title: r.title, spec: r.spec, track: r.module.track }));
  }

  /** The spec of a quiz members can still see; null once it is archived or removed. */
  async activeQuiz(exerciseId: string): Promise<{ spec: unknown } | null> {
    return this.prisma.exercise.findFirst({
      where: { id: exerciseId, type: 'quiz', status: 'active', module: ACTIVE_MODULE },
      select: { spec: true },
    });
  }

  async cards(userId: string): Promise<StoredCard[]> {
    const rows = await this.prisma.reviewCard.findMany({
      where: { userId },
      select: {
        id: true,
        sourceKind: true,
        sourceId: true,
        sourceKey: true,
        step: true,
        dueOn: true,
        lastReviewedAt: true,
      },
    });
    return rows.map(toStored);
  }

  async card(userId: string, id: string): Promise<StoredCard | null> {
    const row = await this.prisma.reviewCard.findFirst({ where: { id, userId } });
    return row ? toStored(row) : null;
  }

  /** New cards due today. A card created meanwhile by another tab is kept (skipDuplicates). */
  async createCards(userId: string, cards: NewCard[], today: string): Promise<void> {
    await this.prisma.reviewCard.createMany({
      data: cards.map((c) => ({ ...c, userId, dueOn: dateOf(today) })),
      skipDuplicates: true,
    });
  }

  /**
   * Saves an answer only while the card is still due, so a second tab answering the same
   * card cannot move it up two steps. false when nothing was saved.
   */
  async saveAnswer(
    userId: string,
    id: string,
    today: string,
    next: { step: number; dueOn: string; correct: boolean; at: Date },
  ): Promise<boolean> {
    const { count } = await this.prisma.reviewCard.updateMany({
      where: { id, userId, dueOn: { lte: dateOf(today) } },
      data: {
        step: next.step,
        dueOn: dateOf(next.dueOn),
        lastResult: next.correct ? 'correct' : 'wrong',
        lastReviewedAt: next.at,
      },
    });
    return count === 1;
  }
}

function toStored(row: {
  id: string;
  sourceKind: string;
  sourceId: string;
  sourceKey: string;
  step: number;
  dueOn: Date;
  lastReviewedAt: Date | null;
}): StoredCard {
  return {
    id: row.id,
    sourceKind: row.sourceKind as SpacedReviewKind,
    sourceId: row.sourceId,
    sourceKey: row.sourceKey,
    step: row.step,
    dueOn: dayOf(row.dueOn),
    reviewedOn: row.lastReviewedAt ? vietnamDay(row.lastReviewedAt) : null,
  };
}
