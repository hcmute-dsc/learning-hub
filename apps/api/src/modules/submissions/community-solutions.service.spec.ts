import type { ExerciseState } from '@hub/shared';
import type { AuthUser } from '../../common/auth.decorators';
import { REQUIRED_ROLES } from '../../common/auth.decorators';
import type { Clock } from '../../infrastructure/clock';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import type { CatalogReader } from '../catalog/catalog.reader';
import { CommunitySolutionsController } from './community-solutions.controller';
import { CommunitySolutionsService } from './community-solutions.service';
import type { ExerciseStateService } from './exercise-state.service';

const MEMBER: AuthUser = { id: 'u1', githubLogin: 'alice', status: 'active', roles: ['member'] };
const OTHER: AuthUser = { id: 'u2', githubLogin: 'bob', status: 'active', roles: ['member'] };
const MENTOR: AuthUser = { id: 'u3', githubLogin: 'mai', status: 'active', roles: ['mentor'] };
const ADMIN: AuthUser = { id: 'u4', githubLogin: 'root', status: 'active', roles: ['admin'] };
const EXERCISE = '00000000-0000-4000-8000-000000000010';
const NOW = new Date('2026-12-01T05:00:00Z');
const UPDATED = new Date('2026-11-30T05:00:00Z');

const SHARED_ROW = {
  id: 's2',
  userId: 'u2',
  sourceType: 'github_pr',
  sourceUrl: 'https://github.com/bob/sql/pull/3',
  status: 'passed',
  submittedAt: new Date('2026-11-30T03:00:00Z'),
  user: { id: 'u2', githubLogin: 'bob', displayName: 'Bob', avatarUrl: null },
};

function setup(
  opts: {
    type?: string;
    state?: ExerciseState;
    submission?: Record<string, unknown> | null;
    updated?: number;
  } = {},
) {
  const prisma = {
    submission: {
      findMany: jest.fn().mockResolvedValue([SHARED_ROW]),
      findUnique: jest.fn().mockResolvedValue(
        opts.submission === undefined
          ? {
              userId: 'u1',
              sourceType: 'github_pr',
              status: 'passed',
              sharedAt: null,
              updatedAt: UPDATED,
              exercise: { requiresReview: false },
            }
          : opts.submission,
      ),
      updateMany: jest.fn().mockResolvedValue({ count: opts.updated ?? 1 }),
    },
  };
  const catalog = {
    exercise: jest
      .fn()
      .mockResolvedValue({ id: EXERCISE, type: opts.type ?? 'code', requiresReview: false }),
  };
  const states = { stateOf: jest.fn().mockResolvedValue(opts.state ?? 'completed') };
  const clock = { now: () => NOW };
  const service = new CommunitySolutionsService(
    prisma as unknown as PrismaService,
    catalog as unknown as CatalogReader,
    states as unknown as ExerciseStateService,
    clock as Clock,
  );
  return { service, prisma, states };
}

describe('CommunitySolutionsService.list (who sees what)', () => {
  it('shows solutions to a member who completed the exercise', async () => {
    const { service } = setup({ state: 'completed' });
    const view = await service.list(MEMBER, EXERCISE);
    expect(view).toMatchObject({ applies: true, unlocked: true, total: 1 });
    expect(view.solutions).toEqual([
      {
        submissionId: 's2',
        member: SHARED_ROW.user,
        sourceType: 'github_pr',
        sourceUrl: 'https://github.com/bob/sql/pull/3',
        submittedAt: '2026-11-30T03:00:00.000Z',
        mine: false,
      },
    ]);
  });

  it.each<ExerciseState>(['not_started', 'attempted', 'in_review', 'needs_changes', 'locked'])(
    'hides them while the member is %s (no spoilers), but tells how many there are',
    async (state) => {
      const { service } = setup({ state });
      expect(await service.list(MEMBER, EXERCISE)).toEqual({
        applies: true,
        unlocked: false,
        total: 1,
        solutions: [],
      });
    },
  );

  it.each([MENTOR, ADMIN])('mentors and admins always see them ($githubLogin)', async (viewer) => {
    const { service } = setup({ state: 'not_started' });
    const view = await service.list(viewer, EXERCISE);
    expect(view.unlocked).toBe(true);
    expect(view.solutions).toHaveLength(1);
  });

  it('reads shared rows of active members only, and never selects the email', async () => {
    const { service, prisma } = setup();
    await service.list(MEMBER, EXERCISE);
    const args = prisma.submission.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      exerciseId: EXERCISE,
      sharedAt: { not: null },
      user: { status: 'active', deletedAt: null },
    });
    expect(args.select.user.select).not.toHaveProperty('email');
  });

  it.each(['quiz', 'self_check'])('does not apply to %s exercises', async (type) => {
    const { service, prisma } = setup({ type });
    expect(await service.list(MEMBER, EXERCISE)).toEqual({
      applies: false,
      unlocked: false,
      total: 0,
      solutions: [],
    });
    expect(prisma.submission.findMany).not.toHaveBeenCalled();
  });
});

describe('CommunitySolutionsService.setShared (the share toggle)', () => {
  it('shares a finished submission of the owner and keeps updated_at', async () => {
    const { service, prisma } = setup();
    expect(await service.setShared(MEMBER, 's1', true)).toEqual({ shared: true });
    expect(prisma.submission.updateMany).toHaveBeenCalledWith({
      where: { id: 's1', userId: 'u1', updatedAt: UPDATED },
      data: { sharedAt: NOW, updatedAt: UPDATED },
    });
  });

  it('turning it off clears shared_at, so the list drops it at once', async () => {
    const { service, prisma } = setup({
      submission: {
        userId: 'u1',
        sourceType: 'github_pr',
        status: 'passed',
        sharedAt: NOW,
        updatedAt: UPDATED,
        exercise: { requiresReview: false },
      },
    });
    expect(await service.setShared(MEMBER, 's1', false)).toEqual({ shared: false });
    expect(prisma.submission.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { sharedAt: null, updatedAt: UPDATED } }),
    );
  });

  it("is 404 for someone else's submission (no hint it exists)", async () => {
    const { service, prisma } = setup();
    await expect(service.setShared(OTHER, 's1', true)).rejects.toMatchObject({ status: 404 });
    expect(prisma.submission.updateMany).not.toHaveBeenCalled();
  });

  it('is 404 for a missing submission', async () => {
    const { service } = setup({ submission: null });
    await expect(service.setShared(MEMBER, 's1', true)).rejects.toMatchObject({ status: 404 });
  });

  it('refuses to share an attempt that did not complete the exercise (409)', async () => {
    const { service, prisma } = setup({
      submission: {
        userId: 'u1',
        sourceType: 'github_pr',
        status: 'failed',
        sharedAt: null,
        updatedAt: UPDATED,
        exercise: { requiresReview: false },
      },
    });
    await expect(service.setShared(MEMBER, 's1', true)).rejects.toMatchObject({ status: 409 });
    expect(prisma.submission.updateMany).not.toHaveBeenCalled();
  });

  it('repeating the same choice changes nothing', async () => {
    const { service, prisma } = setup();
    expect(await service.setShared(MEMBER, 's1', false)).toEqual({ shared: false });
    expect(prisma.submission.updateMany).not.toHaveBeenCalled();
  });

  it('is 409 when a grader changed the submission meanwhile', async () => {
    const { service } = setup({ updated: 0 });
    await expect(service.setShared(MEMBER, 's1', true)).rejects.toMatchObject({ status: 409 });
  });
});

describe('CommunitySolutionsController', () => {
  it('is open to any signed-in member; the service checks owner and view rights', () => {
    expect(Reflect.getMetadata(REQUIRED_ROLES, CommunitySolutionsController)).toBeUndefined();
    for (const handler of ['list', 'share'] as const) {
      expect(
        Reflect.getMetadata(REQUIRED_ROLES, CommunitySolutionsController.prototype[handler]),
      ).toBeUndefined();
    }
  });
});
