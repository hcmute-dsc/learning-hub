import { Reflector } from '@nestjs/core';
import type { EventEmitter2 } from '@nestjs/event-emitter';
import { reviewPraiseSchema, type Role } from '@hub/shared';
import { REQUIRED_ROLES, type AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { checkAccess } from '../identity/auth.guard';
import type { SubmissionReviewService } from '../submissions/submission-review.service';
import { ReviewPraiseService } from './review-praise.service';
import type { ReviewRecords } from './review-records';
import { ReviewsController } from './reviews.controller';
import { ReviewEvents } from './reviews.events';
import { ReviewsService } from './reviews.service';

const as = (id: string, ...roles: Role[]) => ({ id, roles: ['member', ...roles] }) as AuthUser;
const NOW = new Date('2026-12-01T03:00:00Z');

function setup(review: { status: string; praisedAt: Date | null } | null) {
  let stored = review ? { ...review } : null;
  const records = {
    findById: jest.fn(async (id: string) =>
      id === 'r1' && stored
        ? { id: 'r1', submissionId: 's1', reviewerId: 'mentor', ...stored }
        : null,
    ),
  };
  const prisma = {
    review: {
      updateMany: jest.fn(async ({ data }: { data: { praisedAt: Date | null } }) => {
        if (stored) stored = { ...stored, praisedAt: data.praisedAt };
        return { count: 1 };
      }),
    },
  };
  const submissions = { owner: jest.fn(async () => ({ userId: 'member', exerciseId: 'ex-1' })) };
  const events = { emitAsync: jest.fn(async () => []) };
  const service = new ReviewPraiseService(
    prisma as unknown as PrismaService,
    records as unknown as ReviewRecords,
    submissions as unknown as SubmissionReviewService,
    events as unknown as EventEmitter2,
    { now: () => NOW } as unknown as Clock,
  );
  return { service, prisma, events };
}

async function statusOf(promise: Promise<unknown>): Promise<number | undefined> {
  try {
    await promise;
    return undefined;
  } catch (err) {
    if (err instanceof DomainError) return err.status;
    throw err;
  }
}

describe('ReviewPraiseService (learning-hub#156)', () => {
  it('praises an approved review, stores the time and tells the audit log', async () => {
    const { service, prisma, events } = setup({ status: 'approved', praisedAt: null });
    expect(await service.setPraised(as('mentor', 'mentor'), 'r1', true)).toEqual({
      praisedAt: NOW.toISOString(),
    });
    expect(prisma.review.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1', status: 'approved', praisedAt: null },
      data: { praisedAt: NOW },
    });
    expect(events.emitAsync).toHaveBeenCalledWith(ReviewEvents.PraiseChanged, {
      reviewId: 'r1',
      submissionId: 's1',
      memberId: 'member',
      reviewerId: 'mentor',
      actorId: 'mentor',
      praised: true,
    });
  });

  it('lets an admin take the praise back', async () => {
    const praisedAt = new Date('2026-11-30T03:00:00Z');
    const { service, prisma, events } = setup({ status: 'approved', praisedAt });
    expect(await service.setPraised(as('boss', 'admin'), 'r1', false)).toEqual({
      praisedAt: null,
    });
    expect(prisma.review.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1', status: 'approved', praisedAt: { not: null } },
      data: { praisedAt: null },
    });
    expect(events.emitAsync).toHaveBeenCalledWith(
      ReviewEvents.PraiseChanged,
      expect.objectContaining({ actorId: 'boss', praised: false }),
    );
  });

  it('keeps the first praise time and writes nothing when praised again', async () => {
    const praisedAt = new Date('2026-11-30T03:00:00Z');
    const { service, prisma, events } = setup({ status: 'approved', praisedAt });
    expect(await service.setPraised(as('mentor', 'mentor'), 'r1', true)).toEqual({
      praisedAt: praisedAt.toISOString(),
    });
    expect(prisma.review.updateMany).not.toHaveBeenCalled();
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it('answers with the stored state when another click changed it first', async () => {
    const { service, prisma, events } = setup({ status: 'approved', praisedAt: null });
    prisma.review.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await service.setPraised(as('mentor', 'mentor'), 'r1', true)).toEqual({
      praisedAt: null,
    });
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it('refuses another mentor (403), a review asking for changes (409), an unknown one (404)', async () => {
    const approved = setup({ status: 'approved', praisedAt: null });
    expect(await statusOf(approved.service.setPraised(as('other', 'mentor'), 'r1', true))).toBe(
      403,
    );
    expect(approved.prisma.review.updateMany).not.toHaveBeenCalled();

    const changes = setup({ status: 'changes_requested', praisedAt: null });
    expect(await statusOf(changes.service.setPraised(as('mentor', 'mentor'), 'r1', true))).toBe(
      409,
    );
    expect(await statusOf(approved.service.setPraised(as('mentor', 'mentor'), 'nope', true))).toBe(
      404,
    );
  });

  it('PUT /reviews/:id/praise needs the mentor role (admins pass), members are turned away', () => {
    const roles = new Reflector().getAllAndOverride<AuthUser['roles']>(REQUIRED_ROLES, [
      ReviewsController.prototype.setPraise,
      ReviewsController,
    ]);
    expect(roles).toEqual(['mentor']);
    const access = (u: AuthUser) => () =>
      checkAccess({ ...u, status: 'active' } as AuthUser, {
        isPublic: false,
        allowPending: false,
        roles,
      });
    expect(access(as('m'))).toThrow(DomainError);
    expect(access(as('m', 'mentor'))).not.toThrow();
    expect(access({ id: 'a', roles: ['admin'] } as AuthUser)).not.toThrow();
  });

  it('"Khen bài này" ticked in the review form saves the praise with the outcome', async () => {
    const data: Record<string, unknown>[] = [];
    const tx = {
      review: {
        updateMany: jest.fn(async (args: { data: Record<string, unknown> }) => {
          data.push(args.data);
          return { count: 1 };
        }),
      },
    };
    const submissions = {
      forReview: jest.fn(async () => ({ rubric: [] })),
      recordReviewOutcome: jest.fn(
        async (_id: string, _outcome: string, write: (t: typeof tx) => Promise<void>) => {
          await write(tx);
          return { exerciseId: 'ex-1', userId: 'member' };
        },
      ),
    };
    const records = {
      findById: jest.fn(async () => ({
        id: 'r1',
        submissionId: 's1',
        reviewerId: 'mentor',
        status: 'in_progress',
        praisedAt: null,
      })),
    };
    const people = { byIds: jest.fn(async () => new Map()) };
    const events = { emitAsync: jest.fn(async () => []) };
    const reviews = new ReviewsService(
      {} as never,
      submissions as never,
      records as never,
      people as never,
      {} as never,
      {} as never,
      events as never,
      { now: () => NOW } as never,
      {} as never,
    );

    const done = await reviews.complete(as('mentor', 'mentor'), 'r1', {
      outcome: 'approved',
      summaryMd: '',
      praised: true,
    });
    expect(done.praisedAt).toBe(NOW.toISOString());
    expect(data[0]).toMatchObject({ status: 'approved', praisedAt: NOW });
    expect(events.emitAsync).toHaveBeenCalledWith(
      ReviewEvents.PraiseChanged,
      expect.objectContaining({ reviewId: 'r1', actorId: 'mentor', praised: true }),
    );

    events.emitAsync.mockClear();
    const plain = await reviews.complete(as('mentor', 'mentor'), 'r1', {
      outcome: 'approved',
      summaryMd: '',
    });
    expect(plain.praisedAt).toBeNull();
    expect(data[1]).toMatchObject({ praisedAt: null });
    expect(events.emitAsync).not.toHaveBeenCalledWith(
      ReviewEvents.PraiseChanged,
      expect.anything(),
    );
  });

  it('takes only { praised: boolean } (the endpoint body)', () => {
    expect(reviewPraiseSchema.safeParse({ praised: true }).success).toBe(true);
    expect(reviewPraiseSchema.safeParse({ praised: 'yes' }).success).toBe(false);
    expect(reviewPraiseSchema.safeParse({}).success).toBe(false);
    expect(reviewPraiseSchema.safeParse({ praised: true, praisedAt: 'x' }).success).toBe(false);
  });
});
