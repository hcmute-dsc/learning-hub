import { describe, expect, it } from 'vitest';
import { goalMessage, goalProgress, vacationOptions, weekRange } from './weekly-goal';

describe('weekRange', () => {
  it('shows Monday to Sunday, across months and years', () => {
    expect(weekRange('2026-11-30')).toBe('30/11 – 6/12');
    expect(weekRange('2026-12-28')).toBe('28/12 – 3/1');
  });
});

describe('goalProgress', () => {
  it('is the share of the goal, capped at 1', () => {
    expect(goalProgress({ target: 4, done: 1 })).toBe(0.25);
    expect(goalProgress({ target: 3, done: 7 })).toBe(1);
  });

  it('is 0 without a goal', () => {
    expect(goalProgress({ target: null, done: 5 })).toBe(0);
  });
});

describe('goalMessage', () => {
  it('invites to set a goal first', () => {
    expect(goalMessage({ target: null, done: 0, onVacation: false })).toContain('Đặt mục tiêu');
  });

  it('says how many are left, then celebrates', () => {
    expect(goalMessage({ target: 3, done: 1, onVacation: false })).toContain('Còn 2 bài');
    expect(goalMessage({ target: 3, done: 3, onVacation: false })).toContain('Đã đạt');
  });

  it('reassures during a vacation week', () => {
    expect(goalMessage({ target: 3, done: 0, onVacation: true })).toContain('nghỉ phép');
  });
});

describe('vacationOptions', () => {
  it('offers only the weeks whose month still has a pass', () => {
    const goal = { weekStart: '2026-11-30', canTakeVacation: { current: true, next: false } };
    expect(vacationOptions(goal)).toEqual([
      { week: 'current', label: 'Nghỉ tuần này (30/11 – 6/12)' },
    ]);
    expect(vacationOptions({ ...goal, canTakeVacation: { current: false, next: true } })).toEqual([
      { week: 'next', label: 'Nghỉ tuần sau (7/12 – 13/12)' },
    ]);
  });
});
