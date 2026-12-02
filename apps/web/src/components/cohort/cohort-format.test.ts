import { describe, expect, it } from 'vitest';
import {
  chipLabel,
  cohortCodeError,
  cohortDateError,
  cohortPageHref,
  defaultMilestones,
  formatDay,
  formatLongVietnamDay,
  inviteHref,
  mapCohortErrors,
  nextMilestone,
  standingLabel,
  weekLabel,
  withModule,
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

describe('nextMilestone (learning-hub#179)', () => {
  const modules = [
    { id: 'm1', title: 'Chặng 1' },
    { id: 'm2', title: 'Chặng 2' },
    { id: 'm3', title: 'Chặng 3' },
  ];

  it('adds chapter 1, then 2, then 3', () => {
    const first = nextMilestone(modules, [], '2026-12-31');
    expect(first).toEqual({ moduleId: 'm1', title: 'Chặng 1', dueOn: '2026-12-31' });
    const second = nextMilestone(modules, [first!], '2026-12-31');
    expect(second?.moduleId).toBe('m2');
    expect(nextMilestone(modules, [first!, second!], '2026-12-31')?.title).toBe('Chặng 3');
  });

  it('fills a gap left by a removed milestone first', () => {
    const list = [
      { moduleId: 'm1', title: 'Chặng 1', dueOn: '' },
      { moduleId: 'm3', title: 'Chặng 3', dueOn: '' },
    ];
    expect(nextMilestone(modules, list, '')?.moduleId).toBe('m2');
  });

  it('continues after the last milestone once every chapter has one', () => {
    const list = modules.map((m) => ({ moduleId: m.id, title: m.title, dueOn: '' }));
    expect(nextMilestone(modules, list, '')?.moduleId).toBe('m1');
    expect(nextMilestone(modules, list.slice(0, 2).concat(list[0]), '')?.moduleId).toBe('m3');
  });

  it('returns null when the track has no chapters', () => {
    expect(nextMilestone([], [], '')).toBeNull();
  });
});

describe('withModule (learning-hub#179)', () => {
  const modules = [
    { id: 'm1', title: 'Chặng 1' },
    { id: 'm2', title: 'Chặng 2' },
  ];

  it('renames the milestone when its title is still the old chapter title', () => {
    expect(withModule({ moduleId: 'm1', title: 'Chặng 1', dueOn: 'd' }, 'm2', modules)).toEqual({
      moduleId: 'm2',
      title: 'Chặng 2',
      dueOn: 'd',
    });
  });

  it('renames an empty title', () => {
    expect(withModule({ moduleId: 'm1', title: '  ', dueOn: '' }, 'm2', modules).title).toBe(
      'Chặng 2',
    );
  });

  it('keeps a title the admin typed', () => {
    const custom = { moduleId: 'm1', title: 'Tuần 1: làm quen', dueOn: '' };
    expect(withModule(custom, 'm2', modules)).toEqual({ ...custom, moduleId: 'm2' });
  });
});

describe('cohortDateError (learning-hub#227)', () => {
  it('returns an error when the end date precedes the start date', () => {
    expect(cohortDateError('2026-12-10', '2026-12-01')).toContain('Ngày kết thúc');
  });

  it('returns null when dates are missing, equal, or in order', () => {
    expect(cohortDateError('', '2026-12-01')).toBeNull();
    expect(cohortDateError('2026-12-10', '')).toBeNull();
    expect(cohortDateError('2026-12-10', '2026-12-10')).toBeNull();
    expect(cohortDateError('2026-12-01', '2026-12-10')).toBeNull();
  });
});

describe('cohortCodeError, formatLongVietnamDay & mapCohortErrors (#256, #274)', () => {
  it('validates cohort codes in Vietnamese', () => {
    expect(cohortCodeError('git-study-jam-2026')).toBeNull();
    expect(cohortCodeError('')).toContain('mã đợt');
    expect(cohortCodeError('Git_2026')).toContain('chữ thường');
  });

  it('formats YYYY-MM-DD with Vietnamese weekday', () => {
    expect(formatLongVietnamDay('2026-12-07')).toBe('Thứ Hai, 07/12/2026');
    expect(formatLongVietnamDay('2026-12-06')).toBe('Chủ Nhật, 06/12/2026');
    expect(formatLongVietnamDay('')).toBeNull();
  });

  it('maps API error paths to field errors using 1-based milestone labels', () => {
    const mapped = mapCohortErrors([
      { path: 'endsOn', message: 'Ngày kết thúc phải sau ngày bắt đầu.' },
      { path: 'milestones.0.dueOn', message: 'Hạn phải nằm trong thời gian của đợt.' },
      { path: 'milestones.1.title', message: 'Mốc 2: thiếu tên mốc.' },
    ]);
    expect(mapped.endsOn).toContain('Ngày kết thúc');
    expect(mapped.milestoneRows[0]?.dueOn).toBe('Mốc 1: Hạn phải nằm trong thời gian của đợt.');
    expect(mapped.milestoneRows[1]?.title).toBe('Mốc 2: thiếu tên mốc.');
  });
});
