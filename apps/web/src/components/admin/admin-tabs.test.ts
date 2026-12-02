import { describe, expect, it } from 'vitest';
import {
  ADMIN_TABS,
  adminHomeFor,
  adminTabsFor,
  centeredScrollLeft,
  isTabActive,
} from './admin-tabs';

const hrefs = (roles: Parameters<typeof adminTabsFor>[0]) => adminTabsFor(roles).map((t) => t.href);

describe('adminTabsFor', () => {
  it('shows every tab to admins', () => {
    expect(hrefs(['member', 'admin'])).toEqual([
      '/admin',
      '/admin/members',
      '/admin/mentors',
      '/admin/cohorts',
      '/admin/content',
      '/admin/content-reports',
      '/admin/qa',
      '/admin/certificates',
      '/admin/leaderboard',
      '/admin/reports',
      '/admin/audit',
    ]);
  });

  it('shows members to mentors and content to content maintainers only', () => {
    expect(hrefs(['member', 'mentor'])).toEqual([
      '/admin/members',
      '/admin/content-reports',
      '/admin/qa',
    ]);
    expect(hrefs(['member', 'content_maintainer'])).toEqual(['/admin/content']);
    expect(hrefs(['member', 'mentor', 'content_maintainer'])).toEqual([
      '/admin/members',
      '/admin/content',
      '/admin/content-reports',
      '/admin/qa',
    ]);
  });

  it('shows nothing to plain members', () => {
    expect(hrefs(['member'])).toEqual([]);
  });
});

describe('adminHomeFor', () => {
  it('is the first tab the person may open', () => {
    expect(adminHomeFor(['member', 'admin'])).toBe('/admin');
    expect(adminHomeFor(['member', 'mentor'])).toBe('/admin/members');
    expect(adminHomeFor(['member', 'content_maintainer'])).toBe('/admin/content');
    expect(adminHomeFor(['member'])).toBeNull();
  });
});

describe('isTabActive', () => {
  it('matches the tab and its sub-pages, not a lookalike prefix', () => {
    const content = ADMIN_TABS.find((t) => t.href === '/admin/content')!;
    expect(isTabActive(content, '/admin/content')).toBe(true);
    expect(isTabActive(content, '/admin/content/versions/abc')).toBe(true);
    expect(isTabActive(content, '/admin/contentx')).toBe(false);
  });

  it('keeps the overview active on /admin only', () => {
    const overview = ADMIN_TABS[0];
    expect(isTabActive(overview, '/admin')).toBe(true);
    expect(isTabActive(overview, '/admin/members')).toBe(false);
  });
});

describe('centeredScrollLeft', () => {
  it('puts the open tab in the middle of the strip', () => {
    // tab at 500–600 px in a 300 px strip → scroll so 550 is at 150
    expect(centeredScrollLeft(500, 100, 300)).toBe(400);
  });

  it('never scrolls before the first tab', () => {
    expect(centeredScrollLeft(0, 90, 300)).toBe(0);
    expect(centeredScrollLeft(60, 90, 300)).toBe(0);
  });
});

describe('ADMIN_TABS labels (#265)', () => {
  it('uses distinct, page-matching labels without ambiguous "Báo cáo" / "Báo lỗi" collisions', () => {
    const byHref = Object.fromEntries(ADMIN_TABS.map((t) => [t.href, t.label]));
    expect(byHref['/admin/content-reports']).toBe('Lỗi nội dung');
    expect(byHref['/admin/leaderboard']).toBe('Đăng Discord');
    expect(byHref['/admin/reports']).toBe('Báo cáo tiến độ');
    expect(new Set(ADMIN_TABS.map((t) => t.label)).size).toBe(ADMIN_TABS.length);
  });
});
