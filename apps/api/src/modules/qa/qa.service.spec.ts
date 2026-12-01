import type { EventEmitter2 } from '@nestjs/event-emitter';
import { REQUIRED_ROLES, type AuthUser } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { CatalogReader } from '../catalog/catalog.reader';
import type { ExerciseStateService } from '../submissions/exercise-state.service';
import { QaController } from './qa.controller';
import type { QaReportsService } from './qa-reports.service';
import { QaEvents } from './qa.events';
import { QaService } from './qa.service';

const EXERCISE = '00000000-0000-7000-8000-0000000000e1';
const QUESTION = '00000000-0000-7000-8000-0000000000a1';
const NOW = new Date('2026-12-01T05:00:00Z');

const user = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

const author = (login: string, ...roles: string[]) => ({
  githubLogin: login,
  displayName: login,
  avatarUrl: null,
  roles: roles.map((code) => ({ role: { code } })),
});

function setup(opts: { state?: string; postedToday?: number } = {}) {
  const questionRow = {
    id: QUESTION,
    authorId: 'an',
    trackId: 't1',
    targetKind: 'exercise',
    targetId: EXERCISE,
    title: 'Vì sao test đỏ?',
    body: 'Mình bị lỗi ở bước 2',
    status: 'open',
    createdAt: NOW,
    author: author('an'),
    answers: [
      {
        id: 'a1',
        authorId: 'binh',
        body: 'Lời giải: SELECT * FROM t',
        helpful: false,
        hidden: false,
        createdAt: NOW,
        author: author('binh', 'mentor'),
      },
    ],
    track: { slug: 'sql' },
  };
  const findMany = jest.fn(async () => [questionRow]);
  const created: unknown[] = [];
  const tx = {
    $executeRaw: jest.fn(async () => 1),
    question: {
      count: jest.fn(async () => opts.postedToday ?? 0),
      create: jest.fn(async (a: unknown) => created.push(a)),
    },
    answer: {
      count: jest.fn(async () => 0),
      create: jest.fn(async (a: unknown) => created.push(a)),
    },
  };
  const prisma = {
    question: {
      findMany,
      findUnique: jest.fn(async () => questionRow),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<void>) => fn(tx)),
  } as unknown as PrismaService;
  const catalog = {
    exercise: jest.fn(async () => ({ track: { id: 't1' }, title: 'Bài 1' })),
    lesson: jest.fn(),
  } as unknown as CatalogReader;
  const states = {
    stateOf: jest.fn(async () => opts.state ?? 'attempted'),
  } as unknown as ExerciseStateService;
  const emitted: [string, unknown][] = [];
  const events = {
    emitAsync: jest.fn(async (name: string, e: unknown) => emitted.push([name, e])),
  } as unknown as EventEmitter2;
  const clock = { now: () => NOW } as Clock;
  const reports = {
    marks: jest.fn(async () => ({ counts: new Map([['a1', 2]]), mine: new Set([QUESTION]) })),
    closeOnHide: jest.fn(async () => undefined),
  } as unknown as QaReportsService;
  const service = new QaService(prisma, catalog, states, clock, events, reports);
  return { service, prisma, findMany, created, emitted, reports };
}

describe('QaService (learning-hub#139)', () => {
  it('lets any signed-in member use every endpoint (rules are in the service)', () => {
    for (const method of ['list', 'ask', 'answer', 'updateQuestion', 'updateAnswer'] as const) {
      expect(Reflect.getMetadata(REQUIRED_ROLES, QaController.prototype[method])).toBeUndefined();
    }
  });

  it('never sends exercise answers to a member who has not completed it', async () => {
    const { service, findMany } = setup({ state: 'attempted' });
    const thread = await service.list(user('chau'), { kind: 'exercise', id: EXERCISE });
    expect(thread.spoilerHidden).toBe(true);
    expect(thread.questions[0].answers[0].body).toBeNull();
    expect(thread.questions[0].answers[0].author.staff).toBe(true);
    expect(JSON.stringify(thread)).not.toContain('Lời giải');
    // members never receive hidden questions or answers
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { not: 'hidden' } }),
        include: expect.objectContaining({
          answers: expect.objectContaining({ where: { hidden: false } }),
        }),
      }),
    );
  });

  it('shows the asker the answers to their own question before completing it', async () => {
    const { service } = setup({ state: 'attempted' });
    const thread = await service.list(user('an'), { kind: 'exercise', id: EXERCISE });
    expect(thread.questions[0].answers[0].body).toContain('Lời giải');
  });

  it('shows answers once completed, and always to staff', async () => {
    const done = await setup({ state: 'completed' }).service.list(user('chau'), {
      kind: 'exercise',
      id: EXERCISE,
    });
    expect(done.questions[0].answers[0].body).toContain('Lời giải');
    const staff = await setup().service.list(user('mentor', 'mentor'), {
      kind: 'exercise',
      id: EXERCISE,
    });
    expect(staff).toMatchObject({ spoilerHidden: false, canModerate: true });
    expect(staff.questions[0].answers[0].body).toContain('Lời giải');
  });

  it('rings the asker when someone else answers, without the answer text', async () => {
    const { service, emitted } = setup();
    await service.answer(user('binh'), QUESTION, { body: 'Thử lại bước 2 nhé' });
    expect(emitted).toEqual([
      [
        QaEvents.AnswerPosted,
        expect.objectContaining({
          askerId: 'an',
          notifyAsker: true,
          targetTitle: 'Bài 1',
          link: `/exercises/${EXERCISE}#q-${QUESTION}`,
        }),
      ],
    ]);
    expect(JSON.stringify(emitted)).not.toContain('Thử lại');
  });

  it('refuses the 21st post in 24 hours', async () => {
    const { service, created } = setup({ postedToday: 20 });
    await expect(
      service.ask(user('an'), { target: { kind: 'exercise', id: EXERCISE }, body: 'Hỏi' }),
    ).rejects.toMatchObject({ status: 429 });
    expect(created).toEqual([]);
  });

  it('lets only staff hide, and audits it through an event', async () => {
    const member = setup();
    await expect(
      member.service.updateQuestion(user('an'), QUESTION, { hidden: true }),
    ).rejects.toMatchObject({ status: 403 });

    const staff = setup();
    await staff.service.updateQuestion(user('mentor', 'mentor'), QUESTION, { hidden: true });
    expect(staff.prisma.question.updateMany).toHaveBeenCalledWith({
      where: { id: QUESTION, status: 'open' },
      data: { status: 'hidden' },
    });
    expect(staff.emitted[0]).toEqual([
      QaEvents.Moderated,
      expect.objectContaining({ entity: 'question', hidden: true, trackSlug: 'sql' }),
    ]);
    // hiding closes the post's open reports (part 2)
    expect(staff.reports.closeOnHide).toHaveBeenCalledWith(
      'mentor',
      'question',
      QUESTION,
      expect.objectContaining({ id: QUESTION }),
    );
  });

  it('adds report marks: counts for staff, "already reported" for the reporter', async () => {
    const { service, reports } = setup({ state: 'completed' });
    const thread = await service.list(user('chau'), { kind: 'exercise', id: EXERCISE });
    expect(reports.marks).toHaveBeenCalledWith(expect.objectContaining({ id: 'chau' }), false, {
      questionIds: [QUESTION],
      answerIds: ['a1'],
    });
    expect(thread.questions[0]).toMatchObject({ reportedByMe: true });
    expect(thread.questions[0].answers[0]).toMatchObject({ reportCount: 2, reportedByMe: false });
  });

  it('lets the asker resolve, and nobody else among members', async () => {
    const asker = setup();
    await asker.service.updateQuestion(user('an'), QUESTION, { resolved: true });
    expect(asker.prisma.question.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'resolved' } }),
    );
    await expect(
      setup().service.updateQuestion(user('chau'), QUESTION, { resolved: true }),
    ).rejects.toMatchObject({ status: 403 });
  });
});
