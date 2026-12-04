import { describe, expect, it } from 'vitest';
import type { TrackProgress } from '@hub/shared';
import {
  countItems,
  dashboardQuickLinks,
  encouragement,
  pickContinueTrack,
  setupReminders,
  startHeading,
} from './dashboard';

function track(over: Partial<TrackProgress>): TrackProgress {
  return {
    trackId: 't',
    slug: 't',
    title: 'Track',
    level: 'beginner',
    tags: [],
    status: 'active',
    cohort: null,
    enrolledAt: '2026-01-01T00:00:00.000Z',
    lessons: { done: 0, total: 4 },
    exercises: { done: 0, total: 2 },
    percent: 0,
    next: { kind: 'lesson', id: 'l1', title: 'Bài 1' },
    hasSetup: false,
    ...over,
  };
}

describe('countItems', () => {
  it('adds lessons and exercises', () => {
    const t = track({ lessons: { done: 2, total: 4 }, exercises: { done: 1, total: 2 } });
    expect(countItems(t)).toEqual({ done: 3, total: 6 });
  });
});

describe('pickContinueTrack', () => {
  it('returns null when nothing is left to continue', () => {
    expect(pickContinueTrack([])).toBeNull();
    expect(pickContinueTrack([track({ status: 'completed', next: null })])).toBeNull();
    expect(pickContinueTrack([track({ next: null })])).toBeNull();
  });

  it('prefers a started track over a newer untouched one', () => {
    const started = track({ slug: 'a', percent: 30, enrolledAt: '2026-01-01T00:00:00.000Z' });
    const fresh = track({ slug: 'b', percent: 0, enrolledAt: '2026-03-01T00:00:00.000Z' });
    expect(pickContinueTrack([fresh, started])?.slug).toBe('a');
  });

  it('breaks ties with lastActivityAt when present, else most recent enrollment', () => {
    const older = track({ slug: 'a', percent: 10, enrolledAt: '2026-01-01T00:00:00.000Z' });
    const newer = track({ slug: 'b', percent: 50, enrolledAt: '2026-02-01T00:00:00.000Z' });
    expect(pickContinueTrack([older, newer])?.slug).toBe('b');

    const activeRecently = { ...older, lastActivityAt: '2026-04-01T00:00:00.000Z' };
    expect(pickContinueTrack([activeRecently, newer])?.slug).toBe('a');
  });
});

describe('encouragement & startHeading (#245)', () => {
  it('invites a first enrollment', () => {
    expect(encouragement([])).toMatch(/lộ trình đầu tiên/);
  });

  it('celebrates when every track is completed', () => {
    expect(encouragement([track({ status: 'completed', next: null })])).toMatch(
      /hoàn thành toàn bộ 1 lộ trình/,
    );
  });

  it('counts finished bài (never mục) with factual copy and optional weekly progress', () => {
    const a = track({ lessons: { done: 2, total: 4 } });
    const b = track({ exercises: { done: 1, total: 2 } });
    expect(encouragement([a, b])).toBe('Đã hoàn thành 3 bài trên 2 lộ trình.');
    expect(encouragement([a, b])).not.toContain('mục');
    expect(encouragement([a, b])).not.toContain('Giữ vững phong độ');
    expect(encouragement([a, b], 2)).toBe('Tuần này: 2 bài · Tổng 3 bài trên 2 lộ trình.');
  });

  it('nudges a member who has not finished anything yet', () => {
    expect(encouragement([track({})])).toMatch(/bài đầu tiên/);
  });

  it('changes section heading once the member has finished at least one item', () => {
    expect(startHeading(0)).toBe('Bắt đầu từ đâu');
    expect(startHeading(3)).toBe('Bước tiếp theo');
  });
});

describe('dashboardQuickLinks (#259)', () => {
  it('marks Mentoring as external with Vietnamese copy and keeps internal links non-external', () => {
    const links = dashboardQuickLinks(true);
    const mentoring = links.find((l) => l.iconName === 'mentoring');
    expect(mentoring?.external).toBe(true);
    expect(mentoring?.label).toContain('kèm cặp');
    expect(mentoring?.href).toMatch(/^https:\/\//);
    expect(links.filter((l) => l !== mentoring).every((l) => !l.external)).toBe(true);
    expect(dashboardQuickLinks(false).some((l) => l.href === '/tracks')).toBe(false);
  });
});

describe('setupReminders (learning-hub#44)', () => {
  it('reminds about tracks with a setup page where nothing is done yet', () => {
    const fresh = track({ slug: 'docker', hasSetup: true });
    expect(setupReminders([fresh]).map((t) => t.slug)).toEqual(['docker']);
  });

  it('stops once the member finished a first item, or the track has no setup page', () => {
    const started = track({ slug: 'a', hasSetup: true, lessons: { done: 1, total: 4 } });
    const noSetup = track({ slug: 'b', hasSetup: false });
    const done = track({ slug: 'c', hasSetup: true, status: 'completed', next: null });
    expect(setupReminders([started, noSetup, done])).toEqual([]);
  });

  it('lists the newest enrollment first', () => {
    const older = track({ slug: 'sql', hasSetup: true, enrolledAt: '2026-01-01T00:00:00.000Z' });
    const newer = track({ slug: 'docker', hasSetup: true, enrolledAt: '2026-02-01T00:00:00.000Z' });
    expect(setupReminders([older, newer]).map((t) => t.slug)).toEqual(['docker', 'sql']);
  });
});
