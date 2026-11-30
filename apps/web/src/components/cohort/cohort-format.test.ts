import { describe, expect, it } from 'vitest';
import {
  chipLabel,
  cohortPageHref,
  defaultMilestones,
  formatDay,
  inviteHref,
  standingLabel,
  weekLabel,
} from './cohort-format';

describe('cohort labels', () => {
  it('names the week, or says the cohort has not started or is over', () => {
    expect(weekLabel({ phase: 'running', week: 2, weeks: 4 })).toBe('Tuần 2/4');
    expect(weekLabel({ phase: 'upcoming', week: 0, weeks: 4 })).toBe('Chưa bắt đầu');
    expect(weekLabel({ phase: 'ended', week: 4, weeks: 4 })).toBe('Đã kết thúc');
  });

  it('describes the viewer against the milestones', () => {
    expect(standingLabel({ kind: 'ahead' })).toBe('Đi trước');
    expect(standingLabel({ kind: 'on_time' })).toBe('Đúng hạn');
    expect(standingLabel({ kind: 'behind', milestones: 2 })).toBe('Chậm 2 mốc');
  });

  it('builds the chip text, without the next milestone when none is left', () => {
    const chip = {
      trackSlug: 'git',
      code: 'study-jam',
      title: 'Study Jam',
      week: { phase: 'running' as const, week: 2, weeks: 4 },
      next: { title: 'Nhánh', dueOn: '2026-12-13' },
    };
    expect(chipLabel(chip)).toBe('Đợt Study Jam · Tuần 2/4 · mốc tới: Nhánh trước 13/12/2026');
    expect(chipLabel({ ...chip, next: null })).toBe('Đợt Study Jam · Tuần 2/4');
    expect(formatDay('2026-01-05')).toBe('05/01/2026');
  });

  it('builds the cohort page and invitation links', () => {
    expect(cohortPageHref('git')).toBe('/tracks/git/cohort');
    expect(cohortPageHref('git', 'jam-1')).toBe('/tracks/git/cohort?code=jam-1');
    expect(inviteHref('git', 'jam-1')).toBe('/tracks/git?cohort=jam-1');
  });
});

describe('defaultMilestones', () => {
  const modules = ['a', 'b', 'c', 'd'].map((id) => ({ id, title: `Chương ${id}` }));

  it('spreads the chapters over the weeks, due on Sundays', () => {
    // Wed 02/12 to Sun 27/12 = 4 weeks
    expect(defaultMilestones(modules, '2026-12-02', '2026-12-27').map((m) => m.dueOn)).toEqual([
      '2026-12-06',
      '2026-12-13',
      '2026-12-20',
      '2026-12-27',
    ]);
    // 2 weeks for 4 chapters: two per week
    expect(defaultMilestones(modules, '2026-12-07', '2026-12-20').map((m) => m.dueOn)).toEqual([
      '2026-12-13',
      '2026-12-13',
      '2026-12-20',
      '2026-12-20',
    ]);
  });

  it('never goes past the end day and keeps the chapter titles', () => {
    const list = defaultMilestones(modules.slice(0, 2), '2026-12-07', '2026-12-16');
    expect(list).toEqual([
      { moduleId: 'a', title: 'Chương a', dueOn: '2026-12-13' },
      { moduleId: 'b', title: 'Chương b', dueOn: '2026-12-16' },
    ]);
    expect(defaultMilestones(modules, '2026-12-20', '2026-12-07')).toEqual([]);
  });
});
