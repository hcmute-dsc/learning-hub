import type { EventEmitter2 } from '@nestjs/event-emitter';
import { REQUIRED_ROLES, type AuthUser } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { SubmissionReviewService } from '../submissions/submission-review.service';
import type { PeopleReader } from '../users/people.reader';
import { PeerReviewsController } from './peer-reviews.controller';
import { PeerReviewEvents } from './peer-reviews.events';
import { PeerReviewsService } from './peer-reviews.service';

const NOW = new Date('2026-12-01T03:00:00Z');
const member = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

const stored = {
  id: 'p1',
  submissionId: 's1',
  reviewerId: 'an',
  notes: [{ criterion: 'Đúng yêu cầu', note: 'Tốt' }],
  summary: 'Ổn',
  createdAt: NOW,
  helpfulAt: null,
  reportedAt: null,
  reportReason: null,
  reportClosedAt: null,
  hiddenAt: null,
};

/**
 * Peer reviews kept in memory (`givenToday` rows already given today), and the advisory
 * lock as a real queue: a second transaction waits until the first one ends, like
 * pg_advisory_xact_lock.
 */
function setup(givenToday = 0) {
  const rows: { submissionId: string; reviewerId: string }[] = Array.from(
    { length: givenToday },
    (_, i) => ({ submissionId: `old${i}`, reviewerId: 'an' }),
  );
  const peerReview = {
    count: jest.fn(
      async ({ where }: { where: { reviewerId: string; submissionId?: string } }) =>
        rows.filter(
          (r) =>
            r.reviewerId === where.reviewerId &&
            (!where.submissionId || r.submissionId === where.submissionId),
        ).length,
    ),
    create: jest.fn(async ({ data }: { data: { submissionId: string; reviewerId: string } }) => {
      await new Promise((r) => setTimeout(r, 5)); // the insert takes a moment
      rows.push(data);
      return { ...stored, ...data };
    }),
    findMany: jest.fn().mockResolvedValue([stored]),
  };
  let lockTail: Promise<void> = Promise.resolve();
  const prisma = {
    peerReview,
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      let release!: () => void;
      const tx = {
        peerReview,
        $executeRaw: jest.fn(async () => {
          const previous = lockTail;
          lockTail = new Promise<void>((r) => (release = r));
          await previous;
          return 1;
        }),
      };
      try {
        return await fn(tx);
      } finally {
        release?.();
      }
    }),
  };
  const submissions = {
    forReview: jest.fn(async (id: string) => ({
      submission: { id, userId: 'binh', status: 'awaiting_review' },
      exercise: { id: 'e1', type: 'project' },
      rubric: [{ criterion: 'Đúng yêu cầu', weight: 1 }],
    })),
    hasApproved: jest.fn().mockResolvedValue(true),
    owner: jest.fn().mockResolvedValue({ userId: 'binh', exerciseId: 'e1' }),
  };
  const people = {
    byIds: jest
      .fn()
      .mockResolvedValue(
        new Map([['an', { id: 'an', githubLogin: 'an', displayName: 'An', avatarUrl: null }]]),
      ),
  };
  const events = { emitAsync: jest.fn().mockResolvedValue([]) };
  const service = new PeerReviewsService(
    prisma as unknown as PrismaService,
    submissions as unknown as SubmissionReviewService,
    people as unknown as PeopleReader,
    events as unknown as EventEmitter2,
    { now: () => NOW } as Clock,
  );
  return { service, prisma, rows, submissions, people, events };
}

describe('PeerReviewsService', () => {
  it('saves advice without touching the submission and rings the author’s bell', async () => {
    const { service, prisma, events } = setup();
    const view = await service.give(member('an'), 's1', {
      notes: [{ criterion: 'Đúng yêu cầu', note: 'Tốt' }],
      summary: 'Ổn',
    });
    expect(prisma.peerReview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ submissionId: 's1', reviewerId: 'an' }),
      }),
    );
    expect(events.emitAsync).toHaveBeenCalledWith(
      PeerReviewEvents.Given,
      expect.objectContaining({ memberId: 'binh', reviewerId: 'an', exerciseId: 'e1' }),
    );
    expect(view.isMine).toBe(true);
  });

  it('never looks up reviewer names for the author', async () => {
    const { service, people } = setup();
    const [view] = await service.list(member('binh'), 's1');
    expect(view?.reviewer).toBeNull();
    expect(people.byIds).not.toHaveBeenCalled();
  });

  it('leaves hidden advice out for the author but not for a mentor', async () => {
    const { service, prisma } = setup();
    await service.list(member('binh'), 's1');
    expect(prisma.peerReview.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { submissionId: 's1', hiddenAt: null } }),
    );
    await service.list(member('chau', 'mentor'), 's1');
    expect(prisma.peerReview.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { submissionId: 's1' } }),
    );
  });

  it('names the reviewer for a mentor', async () => {
    const { service } = setup();
    const [view] = await service.list(member('chau', 'mentor'), 's1');
    expect(view?.reviewer?.displayName).toBe('An');
  });

  it('turns a double click into one row and a 409', async () => {
    const { service, prisma, events } = setup();
    prisma.peerReview.create.mockRejectedValueOnce({ code: 'P2002' });
    const sent = service.give(member('an'), 's1', {
      notes: [{ criterion: 'Đúng yêu cầu', note: '' }],
      summary: 'Ổn',
    });
    await expect(sent).rejects.toMatchObject({ status: 409 });
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it('saves only one of two parallel posts sent at 4 today (the count runs under a lock)', async () => {
    const { service, rows, events } = setup(4);
    const input = { notes: [{ criterion: 'Đúng yêu cầu', note: '' }], summary: 'Ổn' };
    const results = await Promise.allSettled([
      service.give(member('an'), 's1', input),
      service.give(member('an'), 's2', input),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason.status).toBe(409);
    expect(rows).toHaveLength(5);
    expect(events.emitAsync).toHaveBeenCalledTimes(1);
  });

  it('is open to any signed-in member: the rules decide per submission', () => {
    for (const handler of ['invite', 'give', 'list'] as const) {
      const roles = Reflect.getMetadata(REQUIRED_ROLES, PeerReviewsController.prototype[handler]);
      expect(roles).toBeUndefined();
    }
  });
});
