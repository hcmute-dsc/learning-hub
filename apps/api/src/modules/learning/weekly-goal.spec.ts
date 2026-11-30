import {
  addWeeks,
  canCancelVacation,
  canTakeVacation,
  countByWeek,
  goalForWeek,
  vacationMonth,
  weekStartOf,
  weeklyChain,
  type GoalChange,
} from './weekly-goal';

/** A moment given in Vietnam time (UTC+7). */
const vn = (local: string) => new Date(`${local}+07:00`);

describe('weekStartOf (Vietnam weeks start on Monday)', () => {
  it('puts Sunday 23:59 VN in the week that started on the Monday before', () => {
    // Sunday 29/11/2026 23:59 VN
    expect(weekStartOf(vn('2026-11-29T23:59:59'))).toBe('2026-11-23');
  });

  it('starts a new week at Monday 00:00 VN', () => {
    expect(weekStartOf(vn('2026-11-30T00:00:00'))).toBe('2026-11-30');
  });

  it('uses Vietnam time, not UTC: Sunday 17:00 UTC is already Monday in Vietnam', () => {
    expect(weekStartOf(new Date('2026-11-29T17:00:00Z'))).toBe('2026-11-30');
    expect(weekStartOf(new Date('2026-11-29T16:59:59Z'))).toBe('2026-11-23');
  });

  it('keeps a Monday as its own week start and works across years', () => {
    expect(weekStartOf(vn('2026-11-23T12:00:00'))).toBe('2026-11-23');
    expect(weekStartOf(vn('2027-01-01T08:00:00'))).toBe('2026-12-28');
  });
});

describe('addWeeks', () => {
  it('moves by whole weeks, across months and years', () => {
    expect(addWeeks('2026-11-30', 1)).toBe('2026-12-07');
    expect(addWeeks('2026-11-30', -1)).toBe('2026-11-23');
    expect(addWeeks('2026-12-28', 1)).toBe('2027-01-04');
  });
});

describe('countByWeek (progress in a week)', () => {
  it('counts each moment in its Vietnam week', () => {
    const counts = countByWeek([
      vn('2026-11-23T00:00:00'),
      vn('2026-11-29T23:59:59'),
      vn('2026-11-30T00:00:00'),
    ]);
    expect(counts.get('2026-11-23')).toBe(2);
    expect(counts.get('2026-11-30')).toBe(1);
  });

  it('is empty without activity', () => {
    expect(countByWeek([]).size).toBe(0);
  });
});

describe('goalForWeek', () => {
  const goals: GoalChange[] = [
    { weekStart: '2026-11-16', target: 3 },
    { weekStart: '2026-11-30', target: 5 },
  ];

  it('is null before the first goal', () => {
    expect(goalForWeek(goals, '2026-11-09')).toBeNull();
    expect(goalForWeek([], '2026-11-30')).toBeNull();
  });

  it('applies a goal from its week until the next change, without rewriting the past', () => {
    expect(goalForWeek(goals, '2026-11-16')).toBe(3);
    expect(goalForWeek(goals, '2026-11-23')).toBe(3);
    expect(goalForWeek(goals, '2026-11-30')).toBe(5);
    expect(goalForWeek(goals, '2026-12-14')).toBe(5);
  });

  it('does not depend on the order of the changes', () => {
    expect(goalForWeek([...goals].reverse(), '2026-11-23')).toBe(3);
  });
});

describe('weeklyChain', () => {
  const current = '2026-11-30';
  const goals: GoalChange[] = [{ weekStart: '2026-11-02', target: 3 }];
  /** weeklyChain with this week = 30/11 and a goal of 3 from 02/11, unless given. */
  const chainOf = (
    counts: Record<string, number> | Map<string, number>,
    opts: { goals?: GoalChange[]; vacations?: string[]; currentWeek?: string } = {},
  ) =>
    weeklyChain({
      counts: counts instanceof Map ? counts : new Map(Object.entries(counts)),
      goals: opts.goals ?? goals,
      vacations: new Set(opts.vacations ?? []),
      currentWeek: opts.currentWeek ?? current,
    });

  it('is 0 without a goal', () => {
    expect(chainOf({ '2026-11-30': 9 }, { goals: [] }).chain).toBe(0);
  });

  it('counts met weeks back from last week; an unmet current week is still open', () => {
    expect(chainOf({ '2026-11-16': 3, '2026-11-23': 4, '2026-11-30': 1 }).chain).toBe(2);
  });

  it('adds the current week once it is met', () => {
    expect(chainOf({ '2026-11-23': 3, '2026-11-30': 3 }).chain).toBe(2);
  });

  it("uses the month's pass on its own for a missed week between met weeks", () => {
    expect(chainOf({ '2026-11-09': 3, '2026-11-16': 2, '2026-11-23': 3 })).toEqual({
      chain: 2,
      autoVacations: ['2026-11-16'],
    });
  });

  it("breaks on a missed past week when that month's pass is already used", () => {
    const counts = { '2026-11-09': 3, '2026-11-16': 2, '2026-11-23': 3 };
    expect(chainOf(counts, { vacations: ['2026-11-02'] }).chain).toBe(1);
  });

  it('never spends a pass on a chain that is already broken further back', () => {
    expect(chainOf({ '2026-11-23': 3 })).toEqual({ chain: 1, autoVacations: [] });
  });

  it('auto-uses at most one pass per month; each month has its own', () => {
    const counts = { '2026-10-19': 1, '2026-11-02': 1, '2026-11-09': 1, '2026-11-16': 1 };
    expect(chainOf(counts, { goals: [{ weekStart: '2026-10-19', target: 1 }] })).toEqual({
      chain: 4,
      autoVacations: ['2026-11-23', '2026-10-26'],
    });
  });

  it('skips a vacation week: it neither breaks nor adds', () => {
    const counts = { '2026-11-09': 3, '2026-11-23': 3 };
    expect(chainOf(counts, { vacations: ['2026-11-16'] }).chain).toBe(2);
  });

  it('counts a vacation week that was met anyway', () => {
    const counts = { '2026-11-16': 5, '2026-11-23': 3 };
    expect(chainOf(counts, { vacations: ['2026-11-16'] }).chain).toBe(2);
  });

  it('stops at the first goal: earlier weeks never count', () => {
    const counts = { '2026-10-26': 9, '2026-11-02': 3, '2026-11-09': 3 };
    const opts = { vacations: ['2026-10-19'], currentWeek: '2026-11-16' };
    expect(chainOf(counts, opts).chain).toBe(2);
  });

  it('judges each week by the goal of that week', () => {
    const weekGoals: GoalChange[] = [
      { weekStart: '2026-11-16', target: 2 },
      { weekStart: '2026-11-23', target: 4 },
    ];
    // 23/11 needed 4 and had 2, and November's pass is gone: the chain ends there
    const counts = { '2026-11-16': 2, '2026-11-23': 2 };
    expect(chainOf(counts, { goals: weekGoals, vacations: ['2026-11-02'] }).chain).toBe(0);
  });

  it('moves the counted week at the Sunday 23:59 / Monday 00:00 boundary', () => {
    const moments = [vn('2026-11-23T09:00:00'), vn('2026-11-25T09:00:00')];
    const late = countByWeek([...moments, vn('2026-11-29T23:59:59')]);
    const early = countByWeek([...moments, vn('2026-11-30T00:00:00')]);
    const oneGoal = { goals: [{ weekStart: '2026-11-23', target: 3 }] };
    expect(chainOf(late, oneGoal).chain).toBe(1);
    // the third action fell into this week: last week missed, this week is still open
    expect(chainOf(early, oneGoal).chain).toBe(0);
  });
});

describe('vacation passes', () => {
  it('belongs to the month of the Monday', () => {
    expect(vacationMonth('2026-11-30')).toBe('2026-11');
  });

  it('allows one week per calendar month', () => {
    expect(canTakeVacation('2026-11-30', [])).toBe(true);
    expect(canTakeVacation('2026-11-30', ['2026-11-09'])).toBe(false);
    expect(canTakeVacation('2026-12-07', ['2026-11-30'])).toBe(true);
    expect(canTakeVacation('2026-11-30', ['2026-11-30'])).toBe(false);
  });

  it('can be cancelled only before its week starts', () => {
    expect(canCancelVacation('2026-12-07', '2026-11-30')).toBe(true);
    expect(canCancelVacation('2026-11-30', '2026-11-30')).toBe(false);
    expect(canCancelVacation('2026-11-23', '2026-11-30')).toBe(false);
  });
});
