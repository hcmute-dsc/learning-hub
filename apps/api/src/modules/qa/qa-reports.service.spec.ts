import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { AuthUser } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { ExerciseStateService } from '../submissions/exercise-state.service';
import { QaEvents } from './qa.events';
import { QaReportsService } from './qa-reports.service';

const QUESTION = '00000000-0000-7000-8000-0000000000a1';
const ANSWER = '00000000-0000-7000-8000-0000000000b1';
const NOW = new Date('2026-12-01T05:00:00Z');

const user = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

function setup(
  opts: { state?: string; answerHidden?: boolean; duplicate?: boolean; open?: number } = {},
) {
  const question = {
    id: QUESTION,
    authorId: 'an',
    targetKind: 'exercise',
    targetId: 'ex1',
    status: 'open',
    track: { slug: 'sql' },
  };
  const answer = {
    id: ANSWER,
    authorId: 'binh',
    hidden: opts.answerHidden ?? false,
    question,
  };
  const prisma = {
    question: { findUnique: jest.fn(async () => question) },
    answer: { findUnique: jest.fn(async () => answer) },
    qaReport: {
      create: jest.fn(async () => {
        if (opts.duplicate) throw Object.assign(new Error('dup'), { code: 'P2002' });
      }),
      updateMany: jest.fn(async () => ({ count: opts.open ?? 1 })),
      findMany: jest.fn(async () => [
        { questionId: QUESTION, answerId: null, reporterId: 'chau' },
        { questionId: null, answerId: ANSWER, reporterId: 'dung' },
        { questionId: null, answerId: ANSWER, reporterId: 'em' },
      ]),
    },
  } as unknown as PrismaService;
  const states = {
    stateOf: jest.fn(async () => opts.state ?? 'completed'),
  } as unknown as ExerciseStateService;
  const emitted: [string, unknown][] = [];
  const events = {
    emitAsync: jest.fn(async (name: string, e: unknown) => emitted.push([name, e])),
  } as unknown as EventEmitter2;
  const clock = { now: () => NOW } as Clock;
  return { service: new QaReportsService(prisma, states, clock, events), prisma, emitted };
}

describe('QaReportsService (learning-hub#139 part 2)', () => {
  it('saves a report and audits it without the reason text', async () => {
    const { service, prisma, emitted } = setup();
    await service.report(user('chau'), 'answer', ANSWER, { reason: 'Lời lẽ xúc phạm' });
    expect(prisma.qaReport.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        reporterId: 'chau',
        answerId: ANSWER,
        reason: 'Lời lẽ xúc phạm',
      }),
    });
    expect(emitted).toEqual([
      [
        QaEvents.Reported,
        expect.objectContaining({ post: 'answer', questionId: QUESTION, withReason: true }),
      ],
    ]);
    expect(JSON.stringify(emitted)).not.toContain('xúc phạm');
  });

  it('turns a second report of the same post into a 409 (unique key)', async () => {
    const { service, emitted } = setup({ duplicate: true });
    await expect(service.report(user('chau'), 'question', QUESTION, {})).rejects.toMatchObject({
      status: 409,
    });
    expect(emitted).toEqual([]);
  });

  it('refuses own posts, hidden posts and answers still covered as spoilers', async () => {
    await expect(
      setup().service.report(user('an'), 'question', QUESTION, {}),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      setup({ answerHidden: true }).service.report(user('chau'), 'answer', ANSWER, {}),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      setup({ state: 'attempted' }).service.report(user('chau'), 'answer', ANSWER, {}),
    ).rejects.toMatchObject({ status: 403 });
    // the asker sees answers to their own question, so they may report them
    await expect(
      setup({ state: 'attempted' }).service.report(user('an'), 'answer', ANSWER, {}),
    ).resolves.toHaveProperty('id');
  });

  it('dismisses open reports and audits the outcome; a repeat is a 409', async () => {
    const { service, prisma, emitted } = setup({ open: 2 });
    await service.dismiss(user('mentor', 'mentor'), { post: 'answer', id: ANSWER });
    expect(prisma.qaReport.updateMany).toHaveBeenCalledWith({
      where: { answerId: ANSWER, status: 'open' },
      data: { status: 'dismissed', resolvedBy: 'mentor', resolvedAt: NOW },
    });
    expect(emitted).toEqual([
      [
        QaEvents.ReportsResolved,
        expect.objectContaining({ outcome: 'dismissed', reports: 2, trackSlug: 'sql' }),
      ],
    ]);
    await expect(
      setup({ open: 0 }).service.dismiss(user('mentor', 'mentor'), { post: 'answer', id: ANSWER }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      setup().service.dismiss(user('chau'), { post: 'answer', id: ANSWER }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('closes the reports on a hidden question and on its answers', async () => {
    const { service, prisma, emitted } = setup({ open: 3 });
    await service.closeOnHide('mentor', 'question', QUESTION, {
      id: QUESTION,
      track: { slug: 'sql' },
    });
    expect(prisma.qaReport.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ questionId: QUESTION }, { answer: { questionId: QUESTION } }],
          status: 'open',
        },
        data: expect.objectContaining({ status: 'hidden' }),
      }),
    );
    expect(emitted[0]).toEqual([
      QaEvents.ReportsResolved,
      expect.objectContaining({ outcome: 'hidden', reports: 3 }),
    ]);
    const none = setup({ open: 0 });
    await none.service.closeOnHide('mentor', 'answer', ANSWER, {
      id: QUESTION,
      track: { slug: 'sql' },
    });
    expect(none.emitted).toEqual([]);
  });

  it('counts open reports for staff and only marks the member’s own reports', async () => {
    const ids = { questionIds: [QUESTION], answerIds: [ANSWER] };
    const staff = await setup().service.marks(user('mentor', 'mentor'), true, ids);
    expect(staff.counts.get(ANSWER)).toBe(2);
    expect(staff.counts.get(QUESTION)).toBe(1);

    const member = setup();
    const marks = await member.service.marks(user('chau'), false, ids);
    expect(marks.counts.size).toBe(0);
    expect(marks.mine.has(QUESTION)).toBe(true);
    expect(member.prisma.qaReport.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ reporterId: 'chau' }) }),
    );
  });
});
