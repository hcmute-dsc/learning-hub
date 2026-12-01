import type { AuthUser } from '../../common/auth.decorators';
import { DomainError } from '../../common/errors';
import type { Clock } from '../../infrastructure/clock';
import type { MemberFact } from './report-stats';
import type { ReportFilter, ReportsRepository } from './reports.repository';
import type { TrackStatsRepository } from './track-stats.repository';
import { TrackStatsService } from './track-stats.service';

const NOW = new Date('2026-11-25T05:00:00Z'); // Wednesday 25/11/2026, 12:00 in Vietnam
const SQL = { id: 't-sql', slug: 'sql-30-days', title: 'SQL 30 ngày' };

const user = (id: string, ...roles: AuthUser['roles']): AuthUser => ({
  id,
  githubLogin: id,
  status: 'active',
  roles: ['member', ...roles],
});

function setup() {
  const filters: ReportFilter[] = [];
  const reports = {
    memberFacts: jest.fn(async (f: ReportFilter): Promise<MemberFact[]> => {
      filters.push(f);
      return [];
    }),
    reviewFacts: jest.fn(async () => []),
  };
  const repo = {
    trackBySlug: jest.fn(async (slug: string) => (slug === SQL.slug ? SQL : null)),
    outline: jest.fn(async () => []),
    doneItems: jest.fn(async () => []),
    firstAttempts: jest.fn(async () => []),
    waitingReviews: jest.fn(async () => []),
    activity: jest.fn(async () => []),
    cohorts: jest.fn(async () => [{ code: 'sql-2026', title: 'Đợt 1 năm 2026' }]),
  };
  const clock = { now: () => NOW } as Clock;
  const service = new TrackStatsService(
    reports as unknown as ReportsRepository,
    repo as unknown as TrackStatsRepository,
    clock,
  );
  return { service, repo, reports, filters };
}

async function errorOf(promise: Promise<unknown>): Promise<DomainError> {
  try {
    await promise;
  } catch (e) {
    return e as DomainError;
  }
  throw new Error('expected an error');
}

describe('TrackStatsService access', () => {
  it('lets an admin see any track', async () => {
    const { service } = setup();
    const stats = await service.stats(user('admin-1', 'admin'), SQL.slug);
    expect(stats.track).toEqual({ slug: SQL.slug, title: SQL.title });
  });

  it('lets every mentor see every track, like the review queue (#30)', async () => {
    const { service } = setup();
    // a mentor who mostly reviews another track is still let in
    await expect(service.stats(user('mentor-git', 'mentor'), SQL.slug)).resolves.toMatchObject({
      track: { slug: SQL.slug },
    });
  });

  it('blocks a member with 403, before reading any numbers', async () => {
    // The controller's @Roles('mentor') already stops members (reports.module.spec.ts);
    // the service does not rely on that alone.
    const { service, reports, repo } = setup();
    const err = await errorOf(service.stats(user('an'), SQL.slug));
    expect(err).toBeInstanceOf(DomainError);
    expect(err.status).toBe(403);
    // not even the track lookup: a member learns nothing about the slug
    expect(repo.trackBySlug).not.toHaveBeenCalled();
    expect(reports.memberFacts).not.toHaveBeenCalled();
  });

  it('answers 404 for an unknown slug', async () => {
    const { service } = setup();
    expect((await errorOf(service.stats(user('admin-1', 'admin'), 'khong-co'))).status).toBe(404);
    expect((await errorOf(service.stats(user('mentor-git', 'mentor'), 'khong-co'))).status).toBe(
      404,
    );
  });
});

describe('TrackStatsService numbers', () => {
  it('reads the report facts of this track for the last 14 Vietnam days by default', async () => {
    const { service, filters, repo } = setup();
    const stats = await service.stats(user('admin-1', 'admin'), SQL.slug);
    expect(stats.period).toEqual({ from: '2026-11-12', to: '2026-11-25', days: 14 });
    expect(stats.previous.period).toEqual({ from: '2026-10-29', to: '2026-11-11' });
    expect(filters).toEqual([
      {
        startsAt: new Date('2026-11-11T17:00:00Z'),
        endsAt: new Date('2026-11-25T17:00:00Z'),
        trackId: SQL.id,
      },
      // the 14 days before, for the comparison
      {
        startsAt: new Date('2026-10-28T17:00:00Z'),
        endsAt: new Date('2026-11-11T17:00:00Z'),
        trackId: SQL.id,
      },
    ]);
    // 12 weeks back from Monday 23/11: Monday 07/09, 00:00 in Vietnam
    expect(repo.activity).toHaveBeenCalledWith(SQL.id, new Date('2026-09-06T17:00:00Z'), undefined);
    expect(stats.weekly).toHaveLength(12);
    expect(stats.generatedAt).toBe(NOW.toISOString());
    expect(stats.inactive).toEqual({ total: 0, learners: [] });
    expect(stats.progress.map((b) => b.learners)).toEqual([0, 0, 0, 0, 0]);
  });

  it('uses the picked period and computes the previous totals from their own facts', async () => {
    const { service, filters, reports } = setup();
    const learner: MemberFact = {
      userId: 'an',
      githubLogin: 'an',
      trackId: SQL.id,
      trackSlug: SQL.slug,
      trackTitle: SQL.title,
      cohort: null,
      enrolledAt: new Date('2026-11-01T00:00:00Z'),
      completedAt: null,
      lessonsInPeriod: 1,
      lessonsDone: 1,
      lessonsTotal: 4,
      exercisesInPeriod: 0,
      exercisesDone: 0,
      exercisesTotal: 0,
      awaitingReview: 0,
      activeInPeriod: true,
      lastActiveAt: new Date('2026-11-24T00:00:00Z'),
    };
    // the current period has one active learner; the week before has nobody yet
    reports.memberFacts.mockImplementationOnce(async (f: ReportFilter) => {
      filters.push(f);
      return [learner];
    });
    const stats = await service.stats(user('admin-1', 'admin'), SQL.slug, 7);
    expect(stats.period).toEqual({ from: '2026-11-19', to: '2026-11-25', days: 7 });
    expect(stats.previous.period).toEqual({ from: '2026-11-12', to: '2026-11-18' });
    expect(filters.map((f) => f.startsAt)).toEqual([
      new Date('2026-11-18T17:00:00Z'),
      new Date('2026-11-11T17:00:00Z'),
    ]);
    expect(stats.totals).toMatchObject({ enrolled: 1, active: 1 });
    expect(stats.previous.totals).toMatchObject({ enrolled: 0, active: 0 });
    // 1 of 4 lessons = 25%: second bucket
    expect(stats.progress.map((b) => b.learners)).toEqual([0, 1, 0, 0, 0]);
  });
});

/** `?cohort=` (learning-hub#152): every number counts only that cohort's learners. */
describe('TrackStatsService cohort', () => {
  it('counts every learner and lists the track cohorts without a cohort', async () => {
    const { service, repo } = setup();
    const stats = await service.stats(user('mentor-git', 'mentor'), SQL.slug);
    expect(stats.cohort).toBeNull();
    expect(stats.cohorts).toEqual([{ code: 'sql-2026', title: 'Đợt 1 năm 2026' }]);
    expect(repo.cohorts).toHaveBeenCalledWith(SQL.id);
    expect(repo.doneItems).toHaveBeenCalledWith(SQL.id, undefined);
  });

  it('passes the cohort to every read, both periods included', async () => {
    const { service, filters, repo } = setup();
    const stats = await service.stats(user('mentor-git', 'mentor'), SQL.slug, 14, 'sql-2026');
    expect(stats.cohort).toBe('sql-2026');
    // the report facts of this period and of the previous one
    expect(filters.map((f) => f.cohort)).toEqual(['sql-2026', 'sql-2026']);
    expect(filters.map((f) => f.trackId)).toEqual([SQL.id, SQL.id]);
    // the funnel, the hardest exercises, the waiting reviews and the weekly activity
    expect(repo.doneItems).toHaveBeenCalledWith(SQL.id, 'sql-2026');
    expect(repo.firstAttempts).toHaveBeenCalledWith(SQL.id, 'sql-2026');
    expect(repo.waitingReviews).toHaveBeenCalledWith(SQL.id, 10, 'sql-2026');
    expect(repo.activity).toHaveBeenCalledWith(SQL.id, expect.any(Date), 'sql-2026');
  });

  it('keeps learners without a cohort with "-", like /admin/reports', async () => {
    const { service, filters, repo } = setup();
    const stats = await service.stats(user('admin-1', 'admin'), SQL.slug, 30, '-');
    expect(stats.cohort).toBe('-');
    expect(filters.map((f) => f.cohort)).toEqual(['-', '-']);
    expect(repo.doneItems).toHaveBeenCalledWith(SQL.id, '-');
  });

  it('gives empty numbers, not an error, for a cohort nobody joined', async () => {
    // Same as /admin/reports?cohort=<unknown>: the SQL simply finds no learner.
    const { service } = setup();
    const stats = await service.stats(user('mentor-git', 'mentor'), SQL.slug, 14, 'khong-co');
    expect(stats.cohort).toBe('khong-co');
    expect(stats.totals).toMatchObject({ enrolled: 0, active: 0 });
    expect(stats.inactive).toEqual({ total: 0, learners: [] });
  });
});
