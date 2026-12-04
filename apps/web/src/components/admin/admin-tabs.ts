import type { Role } from '@hub/shared';

/** Pure helpers for the admin area navigation (tested in admin-tabs.test.ts). */

/** The sections of the admin sidebar (learning-hub#340). */
export type AdminGroupId = 'overview' | 'people' | 'content' | 'system';

export interface AdminTab {
  href: string;
  label: string;
  /** who may open it besides admin (admin passes every check, like the API) */
  roles: Role[];
  /** active only on this exact path (the overview at /admin is a prefix of every tab) */
  exact?: boolean;
  group: AdminGroupId;
}

/** The sections in display order. An empty label means no heading above the links. */
export const ADMIN_GROUPS: { id: AdminGroupId; label: string }[] = [
  { id: 'overview', label: '' },
  { id: 'people', label: 'Người dùng' },
  { id: 'content', label: 'Nội dung' },
  { id: 'system', label: 'Hệ thống' },
];

/**
 * The order is the order of the tabs; the first one a person may open is their "home".
 * Listed by section, so the phone strip reads in the same order as the sidebar.
 */
export const ADMIN_TABS: AdminTab[] = [
  { href: '/admin', label: 'Tổng quan', roles: [], exact: true, group: 'overview' },
  { href: '/admin/members', label: 'Thành viên', roles: ['mentor'], group: 'people' },
  { href: '/admin/mentors', label: 'Mentor', roles: [], group: 'people' },
  { href: '/admin/cohorts', label: 'Đợt học', roles: [], group: 'people' },
  { href: '/admin/certificates', label: 'Chứng nhận', roles: [], group: 'people' },
  { href: '/admin/content', label: 'Nội dung', roles: ['content_maintainer'], group: 'content' },
  { href: '/admin/content-reports', label: 'Lỗi nội dung', roles: ['mentor'], group: 'content' },
  { href: '/admin/qa', label: 'Hỏi đáp', roles: ['mentor'], group: 'content' },
  { href: '/admin/reports', label: 'Báo cáo tiến độ', roles: [], group: 'content' },
  { href: '/admin/leaderboard', label: 'Đăng Discord', roles: [], group: 'content' },
  { href: '/admin/audit', label: 'Nhật ký', roles: [], group: 'system' },
];

export function adminTabsFor(roles: Role[]): AdminTab[] {
  if (roles.includes('admin')) return ADMIN_TABS;
  return ADMIN_TABS.filter((tab) => tab.roles.some((r) => roles.includes(r)));
}

/** Where the header's "Quản trị" link goes, or null when the person has no admin tab. */
export function adminHomeFor(roles: Role[]): string | null {
  return adminTabsFor(roles)[0]?.href ?? null;
}

/** The tab for this path (/admin/content/versions/x → "Nội dung"), for the active state. */
export function isTabActive(tab: AdminTab, pathname: string): boolean {
  if (pathname === tab.href) return true;
  return !tab.exact && pathname.startsWith(`${tab.href}/`);
}

/**
 * The one tab open on this path. When several match, the most specific (longest href)
 * wins. Null when none matches.
 */
export function findActiveTab(tabs: AdminTab[], pathname: string): AdminTab | null {
  let found: AdminTab | null = null;
  for (const tab of tabs) {
    if (!isTabActive(tab, pathname)) continue;
    if (!found || tab.href.length > found.href.length) found = tab;
  }
  return found;
}

export interface AdminTabGroup {
  id: AdminGroupId;
  label: string;
  tabs: AdminTab[];
}

/**
 * The sections the person can see, in ADMIN_GROUPS order, each with its tabs in their own
 * order. A section with no visible tab is left out (a mentor has no "Hệ thống").
 */
export function groupAdminTabs(tabs: AdminTab[]): AdminTabGroup[] {
  const groups: AdminTabGroup[] = [];
  for (const section of ADMIN_GROUPS) {
    const inSection = tabs.filter((tab) => tab.group === section.id);
    if (inSection.length) groups.push({ id: section.id, label: section.label, tabs: inSection });
  }
  return groups;
}

/**
 * On a phone the tabs scroll sideways. Where to scroll so the open tab sits in the
 * middle of the strip (clamped by the browser), e.g. "Nhật ký" is not hidden off-screen.
 */
export function centeredScrollLeft(tabLeft: number, tabWidth: number, stripWidth: number): number {
  return Math.max(0, Math.round(tabLeft + tabWidth / 2 - stripWidth / 2));
}
