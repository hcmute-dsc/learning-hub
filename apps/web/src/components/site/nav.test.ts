import { describe, expect, it } from 'vitest';
import type { Me } from '@hub/shared';
import { ICON_NAMES } from '@/components/ui/icon-meanings';
import { accountLinksFor, canReview, isActivePath, isAdminPath, mainLinksFor } from './nav';

const person = (roles: Me['roles'], status: Me['status'] = 'active'): Me => ({
  id: '00000000-0000-0000-0000-000000000001',
  githubLogin: 'mai',
  displayName: 'Mai',
  avatarUrl: null,
  status,
  roles,
  bio: null,
  theme: 'system',
  showAchievements: true,
  leaderboardOptIn: false,
  studyReminders: true,
});

const labels = (items: { label: string }[]) => items.map((i) => i.label);

describe('mainLinksFor', () => {
  it('gives guests the public sections: catalog (#165) and learning map (#187)', () => {
    expect(mainLinksFor(null).map((l) => l.href)).toEqual(['/tracks', '/roadmap']);
  });

  it('gives members four links, the showcase last, and no Review', () => {
    expect(labels(mainLinksFor(person(['member'])))).toEqual([
      'Bảng điều khiển',
      'Lộ trình',
      'Xếp hạng',
      'Trưng bày',
    ]);
    expect(labels(mainLinksFor(person(['member', 'content_maintainer'])))).not.toContain('Review');
  });

  it('adds Review for mentors and admins, never more than four links', () => {
    for (const roles of [
      ['member', 'mentor'],
      ['member', 'admin'],
    ] as Me['roles'][]) {
      const links = labels(mainLinksFor(person(roles)));
      expect(links.at(-1)).toBe('Review');
      expect(links.length).toBeLessThanOrEqual(4);
    }
  });

  it('keeps the showcase one click away for everyone: main links or account menu', () => {
    for (const roles of [['member'], ['member', 'mentor'], ['member', 'admin']] as Me['roles'][]) {
      const me = person(roles);
      const all = [...mainLinksFor(me), ...accountLinksFor(me)].map((l) => l.href);
      expect(all.filter((href) => href === '/showcase')).toHaveLength(1);
    }
  });

  it('never puts the admin area in the main links', () => {
    expect(labels(mainLinksFor(person(['member', 'admin'])))).not.toContain('Quản trị');
  });
});

describe('canReview', () => {
  it('is true for mentors and admins only', () => {
    expect(canReview(null)).toBe(false);
    expect(canReview(person(['member']))).toBe(false);
    expect(canReview(person(['member', 'mentor']))).toBe(true);
    expect(canReview(person(['member', 'admin']))).toBe(true);
  });
});

describe('accountLinksFor', () => {
  it('lists the learning map, the profile and settings for everyone', () => {
    expect(accountLinksFor(person(['member'])).map(({ href, label }) => ({ href, label }))).toEqual(
      [
        { href: '/roadmap', label: 'Bản đồ học' },
        { href: '/u/mai', label: 'Hồ sơ của tôi' },
        { href: '/settings', label: 'Cài đặt' },
      ],
    );
  });

  it('adds "Quản trị" pointing at the first admin tab the person may open', () => {
    const admin = (roles: Me['roles']) =>
      accountLinksFor(person(roles)).find((l) => l.label === 'Quản trị')?.href;
    expect(admin(['member', 'admin'])).toBe('/admin');
    expect(admin(['member', 'mentor'])).toBe('/admin/members');
    expect(admin(['member', 'content_maintainer'])).toBe('/admin/content');
    expect(admin(['member'])).toBeUndefined();
  });
  it('uses valid semantic IconNames for every link and gives Quản trị its own admin icon', () => {
    const all = [
      ...mainLinksFor(null),
      ...mainLinksFor(person(['member'])),
      ...mainLinksFor(person(['member', 'admin'])),
      ...accountLinksFor(person(['member', 'admin'])),
    ];
    for (const item of all) {
      expect(item.icon && ICON_NAMES.includes(item.icon)).toBe(true);
    }
    const adminItem = accountLinksFor(person(['member', 'admin'])).find(
      (l) => l.label === 'Quản trị',
    );
    expect(adminItem?.icon).toBe('admin');
  });
});

describe('isActivePath & isAdminPath (#268)', () => {
  it('matches the section and its sub-pages, not a lookalike prefix', () => {
    expect(isActivePath('/tracks', '/tracks')).toBe(true);
    expect(isActivePath('/tracks', '/tracks/sql-30-days/lessons/1')).toBe(true);
    expect(isActivePath('/review', '/reviewers')).toBe(false);
  });

  it('highlights Lộ trình while reading a lesson or doing an exercise', () => {
    expect(isActivePath('/tracks', '/lessons/abc')).toBe(true);
    expect(isActivePath('/tracks', '/exercises/xyz')).toBe(true);
    expect(isActivePath('/tracks', '/lessons-extra')).toBe(false);
  });

  it('highlights Quản trị across every /admin/* tab regardless of admin home href', () => {
    expect(isAdminPath('/admin')).toBe(true);
    expect(isAdminPath('/admin/members')).toBe(true);
    expect(isAdminPath('/administrators')).toBe(false);
    expect(isActivePath('/admin/members', '/admin/qa')).toBe(true);
    expect(isActivePath('/admin', '/admin/content')).toBe(true);
    expect(isActivePath('/admin/members', '/dashboard')).toBe(false);
  });
});
