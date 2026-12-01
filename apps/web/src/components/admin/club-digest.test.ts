import { describe, expect, it } from 'vitest';
import type { ClubDigest, ClubDigestStatus, ProblemDetails } from '@hub/shared';
import { clubDigestInputSchema, hasNews } from '@hub/shared';
import { digestActions, isWeekChanged, toggleHidden } from './club-digest';

const digest: ClubDigest = {
  finishers: [{ user: { id: 'u1', displayName: 'An' }, chapters: ['Nhánh'], tracks: [] }],
  praised: [],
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
  editable: false,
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
    expect(digestActions(status({ state: 'posted', editable: true }), [])).toMatchObject({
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

  it('counts a praised member as news until they are hidden', () => {
    const praised: ClubDigest = {
      ...digest,
      finishers: [],
      praised: [
        { user: { id: 'u2', displayName: 'Bình' }, exercise: 'PR đầu tiên', mentor: 'Chi' },
      ],
    };
    expect(hasNews(praised, [])).toBe(true);
    expect(hasNews(praised, ['u2'])).toBe(false);
  });

  it('does not offer updating a post whose message id was not saved', () => {
    const actions = digestActions(status({ state: 'posted', editable: false }), []);
    expect(actions).toMatchObject({ canPost: false, canUpdate: false });
    expect(actions.hint).toContain('không lưu được liên kết');
  });

  it('needs the previewed week in the request body', () => {
    expect(clubDigestInputSchema.safeParse({ note: '' }).success).toBe(false);
    expect(clubDigestInputSchema.safeParse({ weekId: '2026-W47' }).success).toBe(true);
    expect(clubDigestInputSchema.safeParse({ weekId: '2026-11-23' }).success).toBe(false);
  });

  it('tells a week change apart from other conflicts', () => {
    const problem = (over: Partial<ProblemDetails>): ProblemDetails => ({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      code: 'CONFLICT',
      ...over,
    });
    expect(isWeekChanged(problem({ errors: [{ path: 'weekId', message: 'x' }] }))).toBe(true);
    expect(isWeekChanged(problem({}))).toBe(false);
    expect(
      isWeekChanged(problem({ status: 422, errors: [{ path: 'weekId', message: 'x' }] })),
    ).toBe(false);
    expect(isWeekChanged(null)).toBe(false);
  });
});
