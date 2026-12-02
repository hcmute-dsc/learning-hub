import type { Me } from '@hub/shared';
import { adminHomeFor } from '@/components/admin/admin-tabs';

/**
 * What the top bar shows for each person (INFORMATION-ARCHITECTURE §1, learning-hub#97).
 * Pure functions, tested in nav.test.ts, so the role rules live in one place.
 *
 * - Main links: at most 4, the same order on every page.
 * - Account menu (avatar): profile, settings, admin area, sign out.
 * - On phones the main links move into the account menu too (SiteHeader decides with CSS).
 *
 * Hiding a link is only convenience: every page and the API check roles again.
 */

export interface NavItem {
  href: string;
  label: string;
  /** emoji before the label in the account menu (the top bar shows text only) */
  icon?: string;
}

/** The track catalog: public, so guests get it too (learning-hub#165). */
const TRACKS_LINK: NavItem = { href: '/tracks', label: 'Lộ trình', icon: '🧭' };

/**
 * "Bản đồ học" (learning-hub#187): public too. Guests get it as a main link; members have
 * no room left among their four, so it sits at the top of the account menu.
 */
export const ROADMAP_LINK: NavItem = { href: '/roadmap', label: 'Bản đồ học', icon: '🗺️' };

/** Main links for people who are signed in. */
const MEMBER_LINKS: NavItem[] = [
  { href: '/dashboard', label: 'Bảng điều khiển', icon: '🏠' },
  TRACKS_LINK,
  { href: '/leaderboard', label: 'Xếp hạng', icon: '🏆' },
];

/**
 * The capstone showcase (learning-hub#140). Members have room for it as a 4th main link;
 * mentors and admins already use that slot for Review, so for them it is in the account
 * menu instead (at most 4 main links).
 */
export const SHOWCASE_LINK: NavItem = { href: '/showcase', label: 'Trưng bày', icon: '🎨' };

/** Mentor review queue (E7). */
export const REVIEW_LINK: NavItem = { href: '/review', label: 'Review', icon: '📝' };

/** Mentors and admins review project submissions (the API also lets admin pass). */
export function canReview(me: Me | null): boolean {
  return !!me && (me.roles.includes('admin') || me.roles.includes('mentor'));
}

/**
 * Main links in the top bar, 4 for members: members end with Trưng bày, mentors and
 * admins with Review. Guests get the public sections, "Lộ trình" (learning-hub#165) and
 * "Bản đồ học" (learning-hub#187), next to the "Đăng nhập" button.
 */
export function mainLinksFor(me: Me | null): NavItem[] {
  if (!me) return [TRACKS_LINK, ROADMAP_LINK];
  return [...MEMBER_LINKS, canReview(me) ? REVIEW_LINK : SHOWCASE_LINK];
}

/**
 * The account menu, top to bottom. "Quản trị" opens the first admin tab this person
 * may use (mentors → Thành viên, content maintainers → Nội dung, admins → Tổng quan).
 * Sign out is not listed: it is a form button, always last.
 */
export function accountLinksFor(me: Me): NavItem[] {
  const adminHref = adminHomeFor(me.roles);
  return [
    ROADMAP_LINK,
    { href: `/u/${me.githubLogin}`, label: 'Hồ sơ của tôi', icon: '👤' },
    ...(canReview(me) ? [SHOWCASE_LINK] : []),
    { href: '/settings', label: 'Cài đặt', icon: '⚙️' },
    ...(adminHref ? [{ href: adminHref, label: 'Quản trị', icon: '🛠️' }] : []),
  ];
}

/** Same rule as NavLink: the section and every page under it (/tracks/sql → Lộ trình). */
export function isActivePath(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
