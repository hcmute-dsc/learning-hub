import { cohortFilter, learnersOf } from './learner-sql';

/** The cohort filter shared by /admin/reports and the track stats (learning-hub#152). */
describe('cohortFilter', () => {
  it('keeps every enrollment without a cohort', () => {
    expect(cohortFilter(undefined).sql).toBe('');
  });

  it('keeps enrollments without a cohort for "-"', () => {
    const sql = cohortFilter('-');
    expect(sql.sql).toBe('AND e.cohort IS NULL');
    expect(sql.values).toEqual([]);
  });

  it('keeps one cohort code, as a parameter', () => {
    const sql = cohortFilter('sql-2026');
    expect(sql.sql).toBe('AND e.cohort = ?');
    expect(sql.values).toEqual(['sql-2026']);
  });
});

describe('learnersOf', () => {
  it('limits the track learners to the cohort when one is given', () => {
    const all = learnersOf('t-sql');
    expect(all.sql).not.toContain('e.cohort');
    expect(all.values).toEqual(['t-sql']);

    const cohort = learnersOf('t-sql', 'sql-2026');
    expect(cohort.sql).toContain('AND e.cohort = ?');
    expect(cohort.values).toEqual(['t-sql', 'sql-2026']);
  });
});
