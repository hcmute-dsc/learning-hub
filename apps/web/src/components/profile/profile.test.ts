import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ActivityGrid } from './ActivityGrid';
import {
  activeDayEntries,
  activityLevel,
  formatDay,
  formatMonth,
  profileStatTiles,
  toWeeks,
  visibleRoles,
} from './profile';

describe('visibleRoles', () => {
  it('hides "member" when the member has another role', () => {
    expect(visibleRoles(['member', 'admin'])).toEqual(['admin']);
    expect(visibleRoles(['member'])).toEqual(['member']);
  });
});

describe('profileStatTiles (#271)', () => {
  const stats = {
    activeDays: 5,
    lessonsCompleted: 12,
    exercisesCompleted: 4,
    tracksCompleted: 1,
  };

  it('attaches active days to the streak tile instead of completed tracks', () => {
    const tiles = profileStatTiles(stats, {
      streak: { current: 3, longest: 7 },
      badges: [],
    });
    expect(tiles[0]).toMatchObject({
      icon: 'streak',
      label: 'Chuỗi ngày học',
      hint: 'Dài nhất 7 ngày · 5 ngày có học',
    });
    expect(tiles[3]).toEqual({
      icon: 'track',
      value: 1,
      label: 'Lộ trình hoàn thành',
    });
  });

  it('shows active days as the first tile when achievements are hidden', () => {
    const tiles = profileStatTiles(stats, null);
    expect(tiles[0]).toEqual({ icon: 'calendar', value: 5, label: 'Ngày có học' });
    expect(tiles[3].hint).toBeUndefined();
  });
});

describe('activeDayEntries & ActivityGrid (#283)', () => {
  const days = [
    { date: '2026-11-16', count: 0 },
    { date: '2026-11-17', count: 2 },
    { date: '2026-11-18', count: 0 },
    { date: '2026-11-19', count: 5 },
  ];

  it('lists only active days, newest first, with Vietnamese date labels', () => {
    expect(activeDayEntries(days)).toEqual([
      { date: '2026-11-19', label: '19/11/2026', count: 5 },
      { date: '2026-11-17', label: '17/11/2026', count: 2 },
    ]);
  });

  it('renders a keyboard/screen-reader "Xem theo ngày" list and high-contrast empty cells', () => {
    const html = renderToStaticMarkup(createElement(ActivityGrid, { days }));
    expect(html).toContain('Xem theo ngày');
    expect(html).toContain('19/11/2026');
    expect(html).toContain('border-[var(--input-border)]');
    expect(html).not.toContain('tabindex="0"');
    expect(html).not.toContain('dark:');
  });
});

describe('activityLevel', () => {
  it('maps counts to five shades', () => {
    expect([0, 1, 2, 3, 4, 6, 7, 20].map(activityLevel)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('toWeeks', () => {
  it('splits days into weeks of seven, keeping a short last week', () => {
    const days = Array.from({ length: 9 }, (_, i) => ({ date: `d${i}`, count: 0 }));
    expect(toWeeks(days).map((w) => w.length)).toEqual([7, 2]);
  });
});

describe('formatDay / formatMonth', () => {
  it('formats dates the Vietnamese way', () => {
    expect(formatDay('2026-11-17')).toBe('17/11/2026');
    expect(formatMonth('2026-11-16T18:00:00Z')).toBe('tháng 11/2026');
  });
});
