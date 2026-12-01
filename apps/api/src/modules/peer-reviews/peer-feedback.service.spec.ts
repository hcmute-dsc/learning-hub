import type { EventEmitter2 } from '@nestjs/event-emitter';
import { REQUIRED_ROLES, type AuthUser } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { SubmissionReviewService } from '../submissions/submission-review.service';
import type { PeopleReader } from '../users/people.reader';
import { PeerFeedbackController } from './peer-feedback.controller';
import { PeerFeedbackService } from './peer-feedback.service';
import { PeerReviewStatsReader } from './peer-review-stats.reader';
import { PeerReviewEvents } from './peer-reviews.events';

const NOW = new Date('2026-12-02T03:00:00Z'); // 10:00 Vietnam time
const member = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

type Row = Record<string, unknown> & { id: string };

/**
 * One peer review by "an" on "binh"'s submission, kept in memory. updateMany applies the
 * change only when every `where` field still matches, like the SQL it stands for.
 */
function setup(over: Record<string, unknown> = {}) {
  const row: Row = {
    id: 'p1',
    submissionId: 's1',
    reviewerId: 'an',
    notes: [],
    summary: 'Ổn',
    createdAt: NOW,
    helpfulAt: null,
    reportedAt: null,
    reportReason: null,
    reportClosedAt: null,
    hiddenAt: null,
    ...over,
  };
  const same = (a: unknown, b: unknown) =>
    a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b;
  const peerReview = {
    findUnique: jest.fn(async () => ({ ...row })),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        await new Promise((r) => setTimeout(r, 5)); // both requests read before either writes
        if (!Object.entries(where).every(([k, v]) => same(row[k], v))) return { count: 0 };
        Object.assign(row, data);
        return { count: 1 };
      },
    ),
    count: jest.fn().mockResolvedValue(3),
  };
  const submissions = { owner: jest.fn().mockResolvedValue({ userId: 'binh', exerciseId: 'e1' }) };
  const people = {
    byIds: jest
      .fn()
      .mockResolvedValue(
        new Map([['an', { id: 'an', githubLogin: 'an', displayName: 'An', avatarUrl: null }]]),
      ),
  };
  const events = { emitAsync: jest.fn().mockResolvedValue([]) };
  const clock = { now: () => NOW } as Clock;
  const prisma = { peerReview } as unknown as PrismaService;
  const service = new PeerFeedbackService(
    prisma,
    submissions as unknown as SubmissionReviewService,
    people as unknown as PeopleReader,
    events as unknown as EventEmitter2,
    clock,
  );
  return {
    service,
    row,
    peerReview,
    people,
    events,
    stats: new PeerReviewStatsReader(prisma, clock),
  };
}

describe('PeerFeedbackService', () => {
  it('reports for the author without ever naming the adviser, and audits it', async () => {
    const { service, people, events } = setup();
    const view = await service.report(member('binh'), 'p1', ' Lời lẽ khó nghe ');
    expect(view.reviewer).toBeNull();
    expect(view.report).toMatchObject({ reason: 'Lời lẽ khó nghe', open: true });
    expect(people.byIds).not.toHaveBeenCalled();
    expect(events.emitAsync).toHaveBeenCalledWith(
      PeerReviewEvents.Reported,
      expect.objectContaining({ memberId: 'binh', reviewerId: 'an', withReason: true }),
    );
  });

  it('turns two reports at once into one write, one event and a 409', async () => {
    const { service, peerReview, events } = setup();
    const results = await Promise.allSettled([
      service.report(member('binh'), 'p1', undefined),
      service.report(member('binh'), 'p1', undefined),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason.status).toBe(409);
    expect(peerReview.updateMany).toHaveBeenCalledTimes(2);
    expect(events.emitAsync).toHaveBeenCalledTimes(1);
  });

  it('marks helpful once even on a double click, and answers the author anonymously', async () => {
    const { service, row } = setup();
    const results = await Promise.allSettled([
      service.setHelpful(member('binh'), 'p1', true),
      service.setHelpful(member('binh'), 'p1', true),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(row.helpfulAt).toEqual(NOW);
    const again = await service.setHelpful(member('binh'), 'p1', true);
    expect(again).toMatchObject({ helpful: true, reviewer: null });
  });

  it('refuses anyone but the author, even the adviser', async () => {
    const { service } = setup();
    await expect(service.setHelpful(member('an'), 'p1', true)).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.report(member('chau', 'mentor'), 'p1', undefined)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('lets a mentor hide reported advice, closing the report, and audits who did it', async () => {
    const { service, row, events } = setup({ reportedAt: NOW });
    const view = await service.moderate(member('chau', 'mentor'), 'p1', 'hide');
    expect(view).toMatchObject({ hidden: true, report: { open: false }, canModerate: true });
    expect(view.reviewer?.githubLogin).toBe('an');
    expect(row.reportClosedAt).toEqual(NOW);
    expect(events.emitAsync).toHaveBeenCalledWith(
      PeerReviewEvents.Moderated,
      expect.objectContaining({ actorId: 'chau', action: 'hide', reviewerId: 'an' }),
    );
  });

  it('hides it from the author afterwards (404)', async () => {
    const { service } = setup({ hiddenAt: NOW });
    await expect(service.setHelpful(member('binh'), 'p1', true)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('counts helpful advice from before today, hidden ones left out', async () => {
    const { stats, peerReview } = setup();
    await expect(stats.helpfulGiven('an')).resolves.toBe(3);
    expect(peerReview.count).toHaveBeenCalledWith({
      where: {
        reviewerId: 'an',
        hiddenAt: null,
        helpfulAt: { lt: new Date('2026-12-01T17:00:00Z') },
      },
    });
  });

  it('keeps the author’s actions open to members and moderation to mentors', () => {
    const rolesOf = (h: keyof PeerFeedbackController) =>
      Reflect.getMetadata(REQUIRED_ROLES, PeerFeedbackController.prototype[h]);
    expect(rolesOf('setHelpful')).toBeUndefined();
    expect(rolesOf('report')).toBeUndefined();
    expect(rolesOf('memberStats')).toBeUndefined();
    expect(rolesOf('moderate')).toEqual(['mentor']);
    expect(rolesOf('reports')).toEqual(['mentor']);
  });
});
