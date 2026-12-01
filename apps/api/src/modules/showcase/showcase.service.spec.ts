import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { AuthUser } from '../../common/auth.decorators';
import type { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { ShowcaseEvents } from './showcase.events';
import { ShowcaseService } from './showcase.service';

const OWNER: AuthUser = { id: 'u1', githubLogin: 'alice', status: 'active', roles: ['member'] };
const OTHER: AuthUser = { id: 'u2', githubLogin: 'bob', status: 'active', roles: ['member'] };
const ADMIN: AuthUser = { id: 'u3', githubLogin: 'admin', status: 'active', roles: ['admin'] };
const EXERCISE = '00000000-0000-4000-8000-000000000010';

const ROW = {
  id: 'e1',
  userId: 'u1',
  title: 'Shop sách',
  description: 'Web bán sách',
  repoUrl: 'https://github.com/alice/shop/pull/2',
  demoUrl: null,
  publishedAt: new Date('2026-12-01T03:00:00Z'),
  user: { id: 'u1', githubLogin: 'alice', displayName: 'Alice', avatarUrl: null },
  track: { slug: 'web', title: 'Web' },
  exercise: { id: EXERCISE, title: 'Dự án cuối khóa' },
};

function setup(submissions: { status: string; sourceUrl: string | null }[] = []) {
  const prisma = {
    exercise: {
      findFirst: jest.fn().mockResolvedValue({ module: { trackId: 't1' } }),
    },
    submission: { findMany: jest.fn().mockResolvedValue(submissions) },
    track: {
      findMany: jest.fn().mockResolvedValue([
        { slug: 'web', title: 'Web' },
        { slug: 'sql', title: 'SQL' },
      ]),
    },
    cohort: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ code: 'web-k1', title: 'Web khóa 1', track: { slug: 'web' } }]),
    },
    certificate: { findFirst: jest.fn().mockResolvedValue({ userId: 'u1', trackId: 't1' }) },
    showcaseEntry: {
      findMany: jest.fn().mockResolvedValue([ROW]),
      upsert: jest.fn().mockResolvedValue(ROW),
      findUnique: jest.fn().mockResolvedValue({
        userId: 'u1',
        user: { githubLogin: 'alice' },
        track: { slug: 'web' },
      }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const events = { emitAsync: jest.fn().mockResolvedValue([]) };
  const service = new ShowcaseService(
    prisma as unknown as PrismaService,
    events as unknown as EventEmitter2,
  );
  return { service, prisma, events };
}

describe('ShowcaseService.publish', () => {
  it('stores the approved submission link, never one from the member', async () => {
    const { service, prisma } = setup([
      { status: 'approved', sourceUrl: 'https://github.com/alice/shop/pull/2' },
    ]);
    await service.publish(OWNER, EXERCISE, {
      title: 'Shop sách',
      description: 'Web bán sách',
      demoUrl: null,
    });
    expect(prisma.showcaseEntry.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: 'u1',
          exerciseId: EXERCISE,
          trackId: 't1',
          repoUrl: 'https://github.com/alice/shop/pull/2',
        }),
        update: {
          title: 'Shop sách',
          description: 'Web bán sách',
          demoUrl: null,
          repoUrl: 'https://github.com/alice/shop/pull/2',
        },
      }),
    );
  });

  it('refuses before the capstone is approved', async () => {
    const { service, prisma } = setup([]);
    await expect(
      service.publish(OWNER, EXERCISE, { title: 'S', description: 'x', demoUrl: null }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.showcaseEntry.upsert).not.toHaveBeenCalled();
  });

  it('is 404 for an exercise that is not an active capstone', async () => {
    const { service, prisma } = setup();
    prisma.exercise.findFirst.mockResolvedValue(null);
    await expect(
      service.publish(OWNER, EXERCISE, { title: 'S', description: 'x', demoUrl: null }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('ShowcaseService.remove', () => {
  it('lets the owner take it down without an audit entry', async () => {
    const { service, prisma, events } = setup();
    await service.remove(OWNER, 'e1');
    expect(prisma.showcaseEntry.deleteMany).toHaveBeenCalledWith({ where: { id: 'e1' } });
    expect(events.emitAsync).not.toHaveBeenCalled();
  });

  it('records an admin taking down someone else’s entry', async () => {
    const { service, events } = setup();
    await service.remove(ADMIN, 'e1');
    expect(events.emitAsync).toHaveBeenCalledWith(ShowcaseEvents.EntryRemovedByAdmin, {
      actorId: 'u3',
      entryId: 'e1',
      ownerId: 'u1',
      ownerLogin: 'alice',
      trackSlug: 'web',
    });
  });

  it('refuses other members (403) and missing entries (404)', async () => {
    const { service, prisma } = setup();
    await expect(service.remove(OTHER, 'e1')).rejects.toMatchObject({ status: 403 });
    expect(prisma.showcaseEntry.deleteMany).not.toHaveBeenCalled();
    prisma.showcaseEntry.findUnique.mockResolvedValue(null);
    await expect(service.remove(OWNER, 'e1')).rejects.toMatchObject({ status: 404 });
  });
});

describe('ShowcaseService.list', () => {
  it('returns the filters, the tracks and their cohorts, and the entries', async () => {
    const { service, prisma } = setup();
    const list = await service.list(OTHER, { track: 'web', cohort: 'web-k1' });
    expect(list.filters).toEqual({ track: 'web', cohort: 'web-k1', member: null });
    expect(list.options.cohorts).toEqual([
      { code: 'web-k1', title: 'Web khóa 1', trackSlug: 'web' },
    ]);
    expect(list.entries).toEqual([expect.objectContaining({ id: 'e1', canRemove: false })]);
    expect(prisma.showcaseEntry.findMany.mock.calls[0][0].where.AND).toContainEqual({
      user: { enrollments: { some: { cohort: 'web-k1' } } },
    });
    expect(prisma.certificate.findFirst).not.toHaveBeenCalled();
  });

  it('narrows to the member and track of a valid certificate', async () => {
    const { service, prisma } = setup();
    await service.list(OTHER, { certificate: 'abcdefghijklmnopqrstuvwx' });
    expect(prisma.certificate.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: 'abcdefghijklmnopqrstuvwx', revokedAt: null } }),
    );
    expect(prisma.showcaseEntry.findMany.mock.calls[0][0].where.AND).toContainEqual({
      userId: 'u1',
      trackId: 't1',
    });
  });

  it('lists nothing for a missing or revoked certificate', async () => {
    const { service, prisma } = setup();
    prisma.certificate.findFirst.mockResolvedValue(null);
    const list = await service.list(OTHER, { certificate: 'abcdefghijklmnopqrstuvwx' });
    expect(list.entries).toEqual([]);
    expect(prisma.showcaseEntry.findMany).not.toHaveBeenCalled();
  });
});
