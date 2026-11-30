import { addDays, interleave, nextReview, planSession, vietnamDay } from './schedule';

describe('vietnamDay', () => {
  it('uses Vietnam time, not UTC', () => {
    // 2026-12-01 17:30 UTC is 00:30 on 2 December in Vietnam
    expect(vietnamDay(new Date('2026-12-01T17:30:00Z'))).toBe('2026-12-02');
    expect(vietnamDay(new Date('2026-12-01T16:59:59Z'))).toBe('2026-12-01');
  });
});

describe('addDays', () => {
  it('crosses months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('nextReview', () => {
  const today = '2026-12-01';

  it('walks the schedule 1, 3, 7, 21 days on right answers', () => {
    const steps = [0, 1, 2, 3].map((step) => nextReview(step, true, today));
    expect(steps.map((s) => s.intervalDays)).toEqual([1, 3, 7, 21]);
    expect(steps.map((s) => s.step)).toEqual([1, 2, 3, 3]);
    expect(steps[2].dueOn).toBe('2026-12-08');
  });

  it('keeps 21 days once a card reached the last step', () => {
    expect(nextReview(3, true, today)).toEqual({ step: 3, intervalDays: 21, dueOn: '2026-12-22' });
  });

  it('sends a wrong answer back to 1 day, whatever the step', () => {
    expect(nextReview(3, false, today)).toEqual({ step: 0, intervalDays: 1, dueOn: '2026-12-02' });
    expect(nextReview(0, false, today).dueOn).toBe('2026-12-02');
  });
});

describe('planSession', () => {
  const today = '2026-12-10';

  it('creates new cards for a first visit, at most one session', () => {
    const candidates = Array.from({ length: 15 }, (_, i) => `c${i}`);
    const plan = planSession([], candidates, today, 10);
    expect(plan.create).toHaveLength(10);
    expect(plan.session).toEqual(plan.create);
    expect(plan.dueCount).toBe(10);
  });

  it('shows due cards first, oldest first, and fills the rest with new ones', () => {
    const existing = [
      { key: 'b', dueOn: '2026-12-10' },
      { key: 'a', dueOn: '2026-12-08' },
      { key: 'later', dueOn: '2026-12-11' },
    ];
    const plan = planSession(existing, ['a', 'b', 'later', 'n1', 'n2'], today, 3);
    expect(plan.session).toEqual(['a', 'b', 'n1']);
    expect(plan.create).toEqual(['n1']);
    expect(plan.dueCount).toBe(3);
  });

  it('adds no new card while old cards fill the session, but counts every due card', () => {
    const existing = Array.from({ length: 12 }, (_, i) => ({ key: `k${i}`, dueOn: '2026-12-01' }));
    const plan = planSession(existing, [...existing.map((c) => c.key), 'new'], today, 10);
    expect(plan.create).toEqual([]);
    expect(plan.session).toHaveLength(10);
    expect(plan.dueCount).toBe(12);
  });

  it('counts the cards answered today, so reopening after a session adds no new cards', () => {
    const done = Array.from({ length: 10 }, (_, i) => ({
      key: `k${i}`,
      dueOn: '2026-12-11',
      reviewedOn: today,
    }));
    const fresh = Array.from({ length: 15 }, (_, i) => `n${i}`);
    const after = planSession(done, [...done.map((c) => c.key), ...fresh], today, 10);
    expect(after).toEqual({ create: [], session: [], dueCount: 0 });

    // 4 answered today + 2 still due → only 4 new cards today
    const half = [
      ...done.slice(0, 4),
      { key: 'old1', dueOn: '2026-12-09', reviewedOn: '2026-12-06' },
      { key: 'old2', dueOn: today, reviewedOn: null },
    ];
    const plan = planSession(half, [...half.map((c) => c.key), ...fresh], today, 10);
    expect(plan.create).toEqual(['n0', 'n1', 'n2', 'n3']);
    expect(plan.session).toEqual(['old1', 'old2', 'n0', 'n1', 'n2', 'n3']);
    expect(plan.dueCount).toBe(6);

    // the next day the budget is back
    expect(planSession(done, fresh, '2026-12-11', 10).create).toHaveLength(10);
  });

  it('skips cards whose source is gone (lesson or question removed)', () => {
    const plan = planSession([{ key: 'gone', dueOn: '2026-12-01' }], [], today, 10);
    expect(plan).toEqual({ create: [], session: [], dueCount: 0 });
  });
});

describe('interleave', () => {
  it('alternates two lists and keeps the rest of the longer one', () => {
    expect(interleave<number | string>([1, 2, 3], ['a'])).toEqual([1, 'a', 2, 3]);
  });
});
