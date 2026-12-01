import type { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainError } from '../../../common/errors';
import type { Clock } from '../../../infrastructure/clock';
import type { Env } from '../../../infrastructure/config/env';
import type { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import type { ClubWeekFacts, ClubWeekReader } from '../../leaderboard/club-week.reader';
import { ClubPostGoneError } from '../ports/notification-channel';
import { ClubDigestEvents } from './club-digest.events';
import { ClubDigestService } from './club-digest.service';

const WEDNESDAY = new Date('2026-11-25T05:00:00Z');
const MSG = '999999999999999999';
const WEEK = '2026-W47';
const INPUT = { weekId: WEEK, note: '', hiddenUserIds: [] as string[] };
const LEASE_OVER = 11 * 60_000;

interface Row {
  weekId: string;
  discordMessageId: string | null;
  sentAt: Date | null;
  note: string;
  hiddenUserIds: string[];
  postedAt: Date;
  updatedAt: Date;
}

/** In-memory club_digest_posts: createMany skips a week that already has a row. */
function setup(opts: { rows?: Row[]; facts?: Partial<ClubWeekFacts> } = {}) {
  const rows = [...(opts.rows ?? [])];
  let now = WEDNESDAY;
  const find = (weekId: string) => rows.find((r) => r.weekId === weekId);
  const clubDigestPost = {
    findUnique: jest.fn(async (a: { where: { weekId: string } }) => find(a.where.weekId) ?? null),
    createMany: jest.fn(async (a: { data: Omit<Row, 'discordMessageId'>[] }) => {
      if (find(a.data[0].weekId)) return { count: 0 };
      rows.push({ ...a.data[0], discordMessageId: null, sentAt: null });
      return { count: 1 };
    }),
    update: jest.fn(async (a: { where: { weekId: string }; data: Partial<Row> }) =>
      Object.assign(find(a.where.weekId)!, a.data),
    ),
    delete: jest.fn(async (a: { where: { weekId: string } }) => {
      rows.splice(rows.indexOf(find(a.where.weekId)!), 1);
    }),
    deleteMany: jest.fn(async (a: { where: { weekId: string; postedAt: { lt: Date } } }) => {
      const r = find(a.where.weekId);
      if (r && !r.sentAt && r.postedAt < a.where.postedAt.lt) rows.splice(rows.indexOf(r), 1);
    }),
  };
  const facts: ClubWeekFacts = {
    chapters: [],
    tracks: [],
    trackActivity: [],
    reviewers: [{ displayName: 'Mentor', count: 2 }],
    approvedReviews: [],
    ...opts.facts,
  };
  const reader = { factsBetween: jest.fn(async () => facts) };
  const poster = {
    enabled: true,
    post: jest.fn(async () => ({ messageId: MSG as string | null })),
    edit: jest.fn(async (_id: string, _message: unknown) => {}),
  };
  const events = { emitAsync: jest.fn(async () => []) };
  const $executeRaw = jest.fn(async (..._args: unknown[]) => 1);
  const tx = { clubDigestPost, $executeRaw };
  const prisma = {
    clubDigestPost,
    $executeRaw,
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const service = new ClubDigestService(
    prisma as unknown as PrismaService,
    { now: () => now } as Clock,
    reader as unknown as ClubWeekReader,
    poster,
    { WEB_ORIGIN: 'https://hub.example' } as Env,
    events as unknown as EventEmitter2,
  );
  const later = (ms: number) => {
    now = new Date(WEDNESDAY.getTime() + ms);
  };
  return { service, rows, poster, events, prisma, later };
}

const posted = (over: Partial<Row> = {}): Row => ({
  weekId: WEEK,
  discordMessageId: MSG,
  sentAt: new Date('2026-11-24T02:00:00Z'),
  note: '',
  hiddenUserIds: [],
  postedAt: new Date('2026-11-24T02:00:00Z'),
  updatedAt: new Date('2026-11-24T02:00:00Z'),
  ...over,
});

describe('ClubDigestService', () => {
  it('posts last week once, keeps the message id and writes the audit event', async () => {
    const { service, rows, poster, events } = setup();
    const status = await service.postNow('admin', { ...INPUT, note: 'Chào' });
    expect(status).toMatchObject({ weekId: WEEK, state: 'posted', note: 'Chào', editable: true });
    expect(status.updatedAt).toBeNull();
    expect(rows[0]).toMatchObject({ discordMessageId: MSG, sentAt: WEDNESDAY });
    expect(poster.post).toHaveBeenCalledTimes(1);
    expect(events.emitAsync).toHaveBeenCalledWith(ClubDigestEvents.Posted, {
      actorId: 'admin',
      weekId: WEEK,
      members: 0,
      hidden: 0,
    });

    await expect(service.postNow('admin', INPUT)).rejects.toBeInstanceOf(DomainError);
    expect(poster.post).toHaveBeenCalledTimes(1);
  });

  it('takes the week under an advisory lock named after it', async () => {
    const { service, prisma } = setup();
    await service.postNow('admin', INPUT);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const [sql, key] = prisma.$executeRaw.mock.calls[0] as [string[], string];
    expect(sql.join('?')).toContain('pg_advisory_xact_lock(hashtextextended(?, 0))');
    expect(key).toBe(`club-digest:${WEEK}`);
  });

  it('refuses a second click while the first one is still posting', async () => {
    const { service, poster } = setup({
      rows: [
        posted({
          discordMessageId: null,
          sentAt: null,
          postedAt: new Date(WEDNESDAY.getTime() - 60_000),
        }),
      ],
    });
    expect((await service.status()).state).toBe('posting');
    await expect(service.postNow('admin', INPUT)).rejects.toBeInstanceOf(DomainError);
    expect(poster.post).not.toHaveBeenCalled();
  });

  it('frees the week when Discord refuses the post', async () => {
    const { service, rows, poster } = setup();
    poster.post.mockRejectedValueOnce(new Error('503'));
    await expect(service.postNow('admin', INPUT)).rejects.toMatchObject({ status: 502 });
    expect(rows).toEqual([]);
  });

  it('reports the post and audits it when saving the message id fails', async () => {
    const { service, poster, events, prisma } = setup();
    prisma.clubDigestPost.update.mockRejectedValueOnce(new Error('db down'));
    await expect(service.postNow('admin', INPUT)).resolves.toMatchObject({ weekId: WEEK });
    expect(poster.post).toHaveBeenCalledTimes(1);
    expect(events.emitAsync).toHaveBeenCalledWith(ClubDigestEvents.Posted, expect.anything());
  });

  it('never posts the week twice when the message id could not be saved', async () => {
    const { service, rows, poster, prisma, later } = setup();
    prisma.clubDigestPost.update.mockRejectedValueOnce(new Error('check violation'));
    const status = await service.postNow('admin', INPUT);
    expect(status).toMatchObject({ state: 'posted', editable: false });
    expect(rows[0]).toMatchObject({ discordMessageId: null, sentAt: WEDNESDAY });

    later(LEASE_OVER);
    expect((await service.status()).state).toBe('posted');
    await expect(service.postNow('admin', INPUT)).rejects.toMatchObject({ status: 409 });
    await expect(service.update('admin', INPUT)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('không lưu được liên kết'),
    });
    expect(poster.post).toHaveBeenCalledTimes(1);
    expect(poster.edit).not.toHaveBeenCalled();
  });

  it('marks the week sent when Discord gives no message id', async () => {
    const { service, rows, poster } = setup();
    poster.post.mockResolvedValueOnce({ messageId: null });
    await expect(service.postNow('admin', INPUT)).resolves.toMatchObject({ state: 'posted' });
    expect(rows[0].sentAt).toEqual(WEDNESDAY);
  });

  it('frees the week after the lease when the request died before Discord answered', async () => {
    const { service, poster, later } = setup({
      rows: [posted({ discordMessageId: null, sentAt: null, postedAt: WEDNESDAY })],
    });
    later(LEASE_OVER);
    expect((await service.status()).state).toBe('not_posted');
    await expect(service.postNow('admin', INPUT)).resolves.toMatchObject({ state: 'posted' });
    expect(poster.post).toHaveBeenCalledTimes(1);
  });

  it('refuses to post or update another week than the one previewed', async () => {
    const { service, poster } = setup({ rows: [posted()] });
    const stale = { ...INPUT, weekId: '2026-W46' };
    await expect(service.postNow('admin', stale)).rejects.toMatchObject({
      status: 409,
      errors: [{ path: 'weekId', message: expect.stringContaining(WEEK) }],
    });
    await expect(service.update('admin', stale)).rejects.toMatchObject({ status: 409 });
    expect(poster.post).not.toHaveBeenCalled();
    expect(poster.edit).not.toHaveBeenCalled();
  });

  it('refuses an empty week', async () => {
    const { service, poster } = setup({ facts: { reviewers: [] } });
    await expect(service.postNow('admin', INPUT)).rejects.toBeInstanceOf(DomainError);
    expect(poster.post).not.toHaveBeenCalled();
  });

  it('edits the posted message and keeps the new note', async () => {
    const { service, rows, poster } = setup({ rows: [posted()] });
    const status = await service.update('admin', { ...INPUT, note: 'Mới' });
    expect(poster.edit).toHaveBeenCalledWith(MSG, expect.anything());
    expect(rows[0].note).toBe('Mới');
    expect(status.updatedAt).toBe(WEDNESDAY.toISOString());
  });

  it('forgets a message deleted on Discord', async () => {
    const { service, rows, poster } = setup({ rows: [posted()] });
    poster.edit.mockRejectedValueOnce(new ClubPostGoneError());
    await expect(service.update('admin', INPUT)).rejects.toMatchObject({ status: 404 });
    expect(rows).toEqual([]);
  });
});
