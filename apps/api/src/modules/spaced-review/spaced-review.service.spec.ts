import { Test } from '@nestjs/testing';
import { REQUIRED_ROLES } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import { ENV } from '../../infrastructure/config/env';
import { InfrastructureModule } from '../../infrastructure/infrastructure.module';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { SpacedReviewController } from './spaced-review.controller';
import { SpacedReviewModule } from './spaced-review.module';
import type { NewCard, SpacedReviewRepository, StoredCard } from './spaced-review.repository';
import { SpacedReviewService } from './spaced-review.service';

// 1 December 2026, 08:00 in Vietnam
const NOW = new Date('2026-12-01T01:00:00Z');
const TRACK = '00000000-0000-7000-8000-000000000001';
const QUIZ = '00000000-0000-7000-8000-000000000002';

const quizSpec = {
  questions: [
    { id: 'q1', type: 'single', prompt: 'Lệnh lưu?', options: ['add', 'commit'], answer: 1 },
  ],
};

/** The repository kept in memory: one member who completed one lesson and one quiz. */
function fakeRepo(enabled = true) {
  const cards: StoredCard[] = [];
  let saveWins = true;
  const repo = {
    enabled: jest.fn(async () => enabled),
    setEnabled: jest.fn(async () => undefined),
    completedLessons: async () => [{ trackId: TRACK, terms: ['commit'] }],
    glossaries: async () => [
      {
        id: TRACK,
        slug: 'git',
        title: 'Git',
        glossary: [{ term: 'commit', anchor: 'commit', meaning: 'lưu một phiên bản', see: [] }],
      },
    ],
    completedQuizzes: async () => [
      { id: QUIZ, title: 'Quiz Git', spec: quizSpec, track: { slug: 'git', title: 'Git' } },
    ],
    activeQuiz: async () => ({ spec: quizSpec }),
    cards: async () => cards.map((c) => ({ ...c })),
    card: async (_u: string, id: string) => cards.find((c) => c.id === id) ?? null,
    createCards: jest.fn(async (_u: string, created: NewCard[], today: string) => {
      for (const c of created) cards.push({ ...c, step: 0, dueOn: today, reviewedOn: null });
    }),
    saveAnswer: jest.fn(
      async (_u: string, id: string, today: string, next: { step: number; dueOn: string }) => {
        if (!saveWins) return false;
        Object.assign(
          cards.find((c) => c.id === id)!,
          {
            step: next.step,
            dueOn: next.dueOn,
            reviewedOn: today,
          },
        );
        return true;
      },
    ),
  };
  return { repo, cards, loseNextSave: () => (saveWins = false) };
}

function service(repo: unknown, now = NOW) {
  const clock: Clock = { now: () => now };
  return new SpacedReviewService(repo as SpacedReviewRepository, clock);
}

describe('SpacedReviewService', () => {
  it('creates the cards lazily on the first session, glossary and quiz mixed', async () => {
    const { repo, cards } = fakeRepo();
    const reviews = service(repo);
    expect(await reviews.summary('an')).toEqual({ enabled: true, dueCount: 2 });
    expect(repo.createCards).not.toHaveBeenCalled(); // the dashboard writes nothing

    const session = await reviews.session('an');
    expect(session.cards.map((c) => c.kind)).toEqual(['glossary', 'quiz']);
    expect(session.cards.map((c) => c.id)).toEqual(cards.map((c) => c.id));
    expect(cards.every((c) => c.dueOn === '2026-12-01')).toBe(true);
    expect(JSON.stringify(session)).not.toContain('"answer"');
  });

  it('returns nothing when the member turned the review off', async () => {
    const { repo } = fakeRepo(false);
    expect(await service(repo).session('an')).toEqual({ enabled: false, dueCount: 0, cards: [] });
    expect(await service(repo).summary('an')).toEqual({ enabled: false, dueCount: 0 });
  });

  it('moves a remembered term 1 day ahead, then 3 days', async () => {
    const { repo, cards } = fakeRepo();
    const reviews = service(repo);
    const [term] = (await reviews.session('an')).cards;

    const first = await reviews.answer('an', term.id, { kind: 'glossary', remembered: true });
    expect(first).toMatchObject({ correct: true, intervalDays: 1, nextDueOn: '2026-12-02' });

    const tomorrow = service(repo, new Date('2026-12-02T01:00:00Z'));
    const second = await tomorrow.answer('an', term.id, { kind: 'glossary', remembered: true });
    expect(second).toMatchObject({ intervalDays: 3, nextDueOn: '2026-12-05' });
    expect(cards[0].step).toBe(2);
  });

  it('grades a quiz card on the server and sends a wrong answer back to 1 day', async () => {
    const { repo, cards } = fakeRepo();
    const reviews = service(repo);
    const quiz = (await reviews.session('an')).cards.find((c) => c.kind === 'quiz')!;
    cards.find((c) => c.id === quiz.id)!.step = 3;

    const result = await reviews.answer('an', quiz.id, { kind: 'quiz', answer: 0 });
    expect(result).toEqual({
      correct: false,
      intervalDays: 1,
      nextDueOn: '2026-12-02',
      quiz: { correctAnswer: 1, explanation: null },
    });
    expect(cards.find((c) => c.id === quiz.id)!.step).toBe(0);
  });

  it('refuses a card that is not due, of another kind, unknown, or answered meanwhile', async () => {
    const { repo, loseNextSave } = fakeRepo();
    const reviews = service(repo);
    const [term] = (await reviews.session('an')).cards;

    await expect(reviews.answer('an', term.id, { kind: 'quiz', answer: 1 })).rejects.toMatchObject({
      status: 422,
    });
    await expect(
      reviews.answer('an', 'missing', { kind: 'glossary', remembered: true }),
    ).rejects.toMatchObject({ status: 404 });

    await reviews.answer('an', term.id, { kind: 'glossary', remembered: false });
    await expect(
      reviews.answer('an', term.id, { kind: 'glossary', remembered: true }),
    ).rejects.toMatchObject({ status: 409 });

    loseNextSave();
    const quiz = (await reviews.session('an')).cards.find((c) => c.kind === 'quiz')!;
    await expect(reviews.answer('an', quiz.id, { kind: 'quiz', answer: 1 })).rejects.toMatchObject({
      status: 409,
    });
  });
});

describe('SpacedReviewModule', () => {
  it('resolves without a database, for any signed-in member', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [InfrastructureModule, SpacedReviewModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(ENV)
      .useValue({})
      .compile();
    expect(moduleRef.get(SpacedReviewService)).toBeInstanceOf(SpacedReviewService);
    expect(Reflect.getMetadata(REQUIRED_ROLES, SpacedReviewController)).toBeUndefined();
  });
});
