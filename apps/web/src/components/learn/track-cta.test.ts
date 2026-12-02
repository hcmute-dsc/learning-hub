import { describe, expect, it } from 'vitest';
import {
  continueLabel,
  trackContinueTarget,
  trackOverviewVisibility,
  trackViewerState,
} from './track-cta';

describe('trackViewerState (#244)', () => {
  it('separates guests, pending/suspended accounts, and active members', () => {
    expect(trackViewerState(null)).toBe('guest');
    expect(trackViewerState({ status: 'pending' })).toBe('pending');
    expect(trackViewerState({ status: 'suspended' })).toBe('pending');
    expect(trackViewerState({ status: 'active' })).toBe('member');
  });
});

describe('trackOverviewVisibility (#247)', () => {
  it('hides progress panel and stat cards for guests and pending accounts', () => {
    expect(trackOverviewVisibility('guest', 65)).toEqual({ showProgress: false, showStats: false });
    expect(trackOverviewVisibility('pending', 65)).toEqual({
      showProgress: false,
      showStats: false,
    });
    expect(trackOverviewVisibility('member', 0)).toEqual({ showProgress: false, showStats: false });
    expect(trackOverviewVisibility('member', 65)).toEqual({ showProgress: true, showStats: true });
  });
});

describe('continueLabel (#246)', () => {
  it('avoids double colons when item titles contain colons', () => {
    const label = continueLabel('Tag: đặt tên phiên bản');
    expect(label).toBe('Tiếp tục “Tag: đặt tên phiên bản”');
    expect(label).not.toContain('Tiếp tục:');
    expect(continueLabel('Compose file', 'Bắt đầu chương')).toBe('Bắt đầu chương “Compose file”');
  });
});

describe('trackContinueTarget (#246)', () => {
  it('sends newly enrolled members to setup when hasSetup is true and doneCount is 0', () => {
    expect(
      trackContinueTarget({
        slug: 'docker',
        hasSetup: true,
        doneCount: 0,
        completed: false,
        next: { kind: 'lesson', id: 'l1', title: 'Bài 1' },
      }),
    ).toEqual({
      kind: 'setup',
      href: '/tracks/docker/setup',
      label: 'Chuẩn bị máy trước khi học',
    });
  });

  it('goes straight to next item once doneCount > 0 or when hasSetup is false', () => {
    expect(
      trackContinueTarget({
        slug: 'docker',
        hasSetup: true,
        doneCount: 2,
        completed: false,
        next: { kind: 'lesson', id: 'l2', title: 'Bài 2: Image' },
      }),
    ).toEqual({
      kind: 'next',
      href: '/lessons/l2',
      label: 'Tiếp tục “Bài 2: Image”',
    });
  });

  it('returns completed or empty when there is no next item', () => {
    expect(
      trackContinueTarget({
        slug: 'docker',
        hasSetup: false,
        doneCount: 5,
        completed: true,
        next: null,
      }),
    ).toEqual({ kind: 'completed' });
    expect(
      trackContinueTarget({
        slug: 'docker',
        hasSetup: false,
        doneCount: 0,
        completed: false,
        next: null,
      }),
    ).toEqual({ kind: 'empty' });
  });
});
