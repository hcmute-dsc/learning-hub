import type { Me, NextItem } from '@hub/shared';
import { trackDocHref } from '@/components/track/track-docs';
import { itemHref } from './links';

export type TrackViewer = 'member' | 'pending' | 'guest';

/**
 * Classifies the visitor on a track overview page (#244):
 * pending/suspended accounts must not be sent into a /login → /pending loop.
 */
export function trackViewerState(me: Pick<Me, 'status'> | null): TrackViewer {
  if (!me) return 'guest';
  return me.status === 'active' ? 'member' : 'pending';
}

/**
 * Guests and pending accounts have no progress yet, so hiding the empty dot grid and
 * 0-count stat cards puts "Bạn sẽ học được gì" above the fold (#247).
 */
export function trackOverviewVisibility(
  viewer: TrackViewer,
  itemCount: number,
): { showProgress: boolean; showStats: boolean } {
  const show = viewer === 'member' && itemCount > 0;
  return { showProgress: show, showStats: show };
}

/**
 * Formats an action label around an item title without double colons (#246):
 * e.g. `Tiếp tục “Tag: đặt tên...”` instead of `Tiếp tục: Tag: đặt tên...`.
 */
export function continueLabel(title: string, verb = 'Tiếp tục'): string {
  return `${verb} “${title}”`;
}

export type TrackContinueTarget =
  | { kind: 'completed' }
  | { kind: 'empty' }
  | { kind: 'setup'; href: string; label: string }
  | { kind: 'next'; href: string; label: string };

/**
 * Single source of truth for where an enrolled member goes next on a track page (#246):
 * matches dashboard setup reminders when `hasSetup && doneCount === 0`.
 */
export function trackContinueTarget({
  slug,
  hasSetup,
  doneCount,
  completed,
  next,
}: {
  slug: string;
  hasSetup: boolean;
  doneCount: number;
  completed: boolean;
  next: NextItem | null;
}): TrackContinueTarget {
  if (completed && !next) return { kind: 'completed' };
  if (hasSetup && doneCount === 0) {
    return {
      kind: 'setup',
      href: trackDocHref(slug, 'setup'),
      label: 'Chuẩn bị máy trước khi học',
    };
  }
  if (next) {
    return {
      kind: 'next',
      href: itemHref(next),
      label: continueLabel(next.title),
    };
  }
  return { kind: 'empty' };
}
