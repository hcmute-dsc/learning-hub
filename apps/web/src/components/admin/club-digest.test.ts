import { describe, expect, it } from 'vitest';
import type { ClubDigest, ClubDigestStatus } from '@hub/shared';
import { hasNews } from '@hub/shared';
import { digestActions, toggleHidden } from './club-digest';

const digest: ClubDigest = {
  finishers: [{ user: { id: 'u1', displayName: 'An' }, chapters: ['Nhánh'], tracks: [] }],
  topTrack: null,
  reviews: { count: 0, topMentor: null },
};

const status = (over: Partial<ClubDigestStatus>): ClubDigestStatus => ({
  weekId: '2026-W47',
  startsAt: '2026-11-15T17:00:00.000Z',
  endsAt: '2026-11-22T17:00:00.000Z',
  enabled: true,
  state: 'not_posted',
  postedAt: null,
  updatedAt: null,
  note: '',
  hiddenUserIds: [],
  preview: digest,
  ...over,
});

describe('club digest (admin)', () => {
  it('has no news once every finisher is hidden and nothing else happened', () => {
    expect(hasNews(digest, [])).toBe(true);
    expect(hasNews(digest, ['u1'])).toBe(false);
    expect(hasNews({ ...digest, reviews: { count: 1, topMentor: null } }, ['u1'])).toBe(true);
  });

  it('toggles a member in and out of the hidden list', () => {
    expect(toggleHidden([], 'u1')).toEqual(['u1']);
    expect(toggleHidden(['u1', 'u2'], 'u1')).toEqual(['u2']);
  });

  it('offers posting first, then only updating', () => {
    expect(digestActions(status({}), [])).toMatchObject({ canPost: true, canUpdate: false });
    expect(digestActions(status({ state: 'posted' }), [])).toMatchObject({
      canPost: false,
      canUpdate: true,
    });
  });

  it('offers nothing while posting, without a webhook, or with nothing to say', () => {
    expect(digestActions(status({ state: 'posting' }), [])).toMatchObject({
      canPost: false,
      canUpdate: false,
    });
    expect(digestActions(status({ enabled: false }), []).hint).toContain('webhook');
    expect(digestActions(status({}), ['u1'])).toMatchObject({ canPost: false });
  });
});
