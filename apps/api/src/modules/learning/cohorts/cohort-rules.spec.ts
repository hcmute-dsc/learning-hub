import { DomainError } from '../../../common/errors';
import {
  assertJoinable,
  assertValidCohort,
  chapterDone,
  cohortStanding,
  cohortWeek,
  nextMilestone,
  percentOf,
} from './cohort-rules';

const M1 = '11111111-1111-4111-8111-111111111111';
const M2 = '22222222-2222-4222-8222-222222222222';

describe('cohortWeek', () => {
  // 2026-12-02 is a Wednesday: week 1 runs Mon 30/11 to Sun 06/12.
  const week = (today: string) => cohortWeek('2026-12-02', '2026-12-27', today);

  it('counts calendar weeks from Monday, the start week being week 1', () => {
    expect(week('2026-12-02')).toEqual({ phase: 'running', week: 1, weeks: 4 });
    expect(week('2026-12-06')).toEqual({ phase: 'running', week: 1, weeks: 4 });
    expect(week('2026-12-07')).toEqual({ phase: 'running', week: 2, weeks: 4 });
    expect(week('2026-12-27')).toEqual({ phase: 'running', week: 4, weeks: 4 });
  });

  it('says when the cohort has not started or is over', () => {
    expect(week('2026-12-01')).toEqual({ phase: 'upcoming', week: 0, weeks: 4 });
    expect(week('2026-12-28')).toEqual({ phase: 'ended', week: 4, weeks: 4 });
  });
});

describe('chapterDone', () => {
  const counts = (exDone: number, exTotal: number, lsDone: number, lsTotal: number) => ({
    exercises: { done: exDone, total: exTotal },
    lessons: { done: lsDone, total: lsTotal },
  });

  it('needs every exercise, and unread lessons do not block it', () => {
    expect(chapterDone(counts(2, 2, 0, 5))).toBe(true);
    expect(chapterDone(counts(1, 2, 5, 5))).toBe(false);
  });

  it('uses the lessons when the chapter has no exercise', () => {
    expect(chapterDone(counts(0, 0, 3, 3))).toBe(true);
    expect(chapterDone(counts(0, 0, 2, 3))).toBe(false);
    expect(chapterDone(counts(0, 0, 0, 0))).toBe(true);
  });
});

describe('cohortStanding', () => {
  const ms = (done: boolean[]) =>
    ['2026-12-06', '2026-12-13', '2026-12-20'].map((dueOn, i) => ({ dueOn, done: done[i] }));

  it('counts milestones whose due day is over and not reached', () => {
    expect(cohortStanding(ms([false, false, false]), '2026-12-14')).toEqual({
      kind: 'behind',
      milestones: 2,
    });
    expect(cohortStanding(ms([true, false, true]), '2026-12-14')).toEqual({
      kind: 'behind',
      milestones: 1,
    });
  });

  it('is ahead when a milestone is reached before its due day', () => {
    expect(cohortStanding(ms([true, true, false]), '2026-12-10')).toEqual({ kind: 'ahead' });
  });

  it('is on time when nothing is late, including on the due day itself', () => {
    expect(cohortStanding(ms([true, false, false]), '2026-12-07')).toEqual({ kind: 'on_time' });
    expect(cohortStanding(ms([false, false, false]), '2026-12-06')).toEqual({ kind: 'on_time' });
  });
});

describe('nextMilestone and percentOf', () => {
  it('finds the first milestone due today or later', () => {
    const list = [{ dueOn: '2026-12-06' }, { dueOn: '2026-12-13' }];
    expect(nextMilestone(list, '2026-12-06')).toBe(list[0]);
    expect(nextMilestone(list, '2026-12-07')).toBe(list[1]);
    expect(nextMilestone(list, '2026-12-14')).toBeNull();
  });

  it('rounds and never divides by zero', () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(0, 0)).toBe(0);
  });
});

describe('assertJoinable', () => {
  it('lets members join until the last day', () => {
    expect(() => assertJoinable({ endsOn: '2026-12-27' }, '2026-12-27')).not.toThrow();
  });

  it('rejects an unknown or ended cohort', () => {
    expect(() => assertJoinable(null, '2026-12-01')).toThrow(
      expect.objectContaining({ status: 404 }),
    );
    expect(() => assertJoinable({ endsOn: '2026-12-27' }, '2026-12-28')).toThrow(
      expect.objectContaining({ status: 409 }),
    );
  });
});

describe('assertValidCohort', () => {
  const track = new Set([M1, M2]);
  const base = { title: 'Đợt 1', startsOn: '2026-12-01', endsOn: '2026-12-27' };

  it('accepts chapters of the track due inside the cohort', () => {
    expect(() =>
      assertValidCohort(
        {
          ...base,
          milestones: [
            { moduleId: M1, title: 'Tuần 1', dueOn: '2026-12-06' },
            { moduleId: M2, title: 'Tuần 2', dueOn: '2026-12-27' },
          ],
        },
        track,
      ),
    ).not.toThrow();
  });

  it('lists every problem: dates, foreign or repeated chapters, due days outside', () => {
    let error: DomainError | null = null;
    try {
      assertValidCohort(
        {
          ...base,
          endsOn: '2026-11-30',
          milestones: [
            { moduleId: M1, title: 'a', dueOn: '2026-12-02' },
            { moduleId: M1, title: 'b', dueOn: '2026-12-02' },
            { moduleId: '33333333-3333-4333-8333-333333333333', title: 'c', dueOn: '2026-02-30' },
          ],
        },
        track,
      );
    } catch (e) {
      error = e as DomainError;
    }
    expect(error?.status).toBe(422);
    expect(error?.errors?.map((e) => e.path)).toEqual([
      'endsOn',
      'milestones.0.dueOn',
      'milestones.1.moduleId',
      'milestones.1.dueOn',
      'milestones.2.moduleId',
      'milestones.2.dueOn',
    ]);
  });
});
