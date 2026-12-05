import { describe, expect, it } from 'vitest';
import {
  ADMIN_TABS,
  adminHomeFor,
  adminTabsFor,
  centeredScrollLeft,
  findActiveTab,
  groupAdminTabs,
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
      '/admin/certificates',
      '/admin/content',
      '/admin/content-reports',
      '/admin/qa',
      '/admin/reports',
      '/admin/leaderboard',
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

describe('findActiveTab', () => {
  const tabs = ADMIN_TABS;
  const labelFor = (pathname: string) => findActiveTab(tabs, pathname)?.label ?? null;

  it('finds the open tab from a nested path', () => {
    expect(labelFor('/admin/content/versions/abc123')).toBe('Nội dung');
    expect(labelFor('/admin/members/42')).toBe('Thành viên');
    expect(labelFor('/admin/content-reports/7')).toBe('Lỗi nội dung');
  });

  it('finds the overview on /admin only', () => {
    expect(labelFor('/admin')).toBe('Tổng quan');
    expect(labelFor('/admin/audit')).toBe('Nhật ký');
  });

  it('finds nothing for a lookalike prefix or a page outside the tabs', () => {
    expect(labelFor('/admin/contentx')).toBeNull();
    expect(labelFor('/admin/ui')).toBeNull();
  });

  it('only looks at the tabs it is given', () => {
    const mentorTabs = adminTabsFor(['member', 'mentor']);
    expect(findActiveTab(mentorTabs, '/admin/content')).toBeNull();
  });
});

describe('groupAdminTabs', () => {
  it('puts every tab in exactly one section', () => {
    const groups = groupAdminTabs(ADMIN_TABS);
    const seen = groups.flatMap((g) => g.tabs.map((t) => t.href));
    expect(seen.sort()).toEqual(ADMIN_TABS.map((t) => t.href).sort());
    expect(new Set(seen).size).toBe(ADMIN_TABS.length);
  });

  it('builds the three sections of the sidebar, overview first', () => {
    const groups = groupAdminTabs(ADMIN_TABS);
    expect(groups.map((g) => g.label)).toEqual(['', 'Người dùng', 'Nội dung', 'Hệ thống']);
    expect(groups[1].tabs.map((t) => t.label)).toEqual([
      'Thành viên',
      'Mentor',
      'Đợt học',
      'Chứng nhận',
    ]);
    expect(groups[2].tabs.map((t) => t.label)).toEqual([
      'Nội dung',
      'Lỗi nội dung',
      'Hỏi đáp',
      'Báo cáo tiến độ',
      'Đăng Discord',
    ]);
    expect(groups[3].tabs.map((t) => t.label)).toEqual(['Nhật ký']);
  });

  it('leaves out a section the person cannot open', () => {
    const groups = groupAdminTabs(adminTabsFor(['member', 'mentor']));
    expect(groups.map((g) => g.id)).toEqual(['people', 'content']);
    expect(groupAdminTabs(adminTabsFor(['member']))).toEqual([]);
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
