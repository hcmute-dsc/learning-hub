import type { NotificationItem } from '@hub/shared';
import type { IconName } from '@/components/ui/icon-meanings';
import type { Tone } from '@/components/ui/tone';

/** Header badge text: nothing for 0, "9+" above nine so the badge stays round. */
export function badgeLabel(count: number): string | null {
  if (count <= 0) return null;
  return count > 9 ? '9+' : String(count);
}

/** Screen-reader name of the bell button. */
export function bellLabel(count: number): string {
  return count > 0 ? `Thông báo, ${count} chưa đọc` : 'Thông báo';
}

/** After a click: the list and count as if the API already answered (optimistic). */
export function markOneRead(
  items: NotificationItem[],
  id: string,
  unread: number,
): { items: NotificationItem[]; unread: number } {
  let changed = false;
  const next = items.map((item) => {
    if (item.id !== id || item.read) return item;
    changed = true;
    return { ...item, read: true };
  });
  return { items: next, unread: changed ? Math.max(0, unread - 1) : unread };
}

export function markEveryRead(items: NotificationItem[]): NotificationItem[] {
  return items.map((item) => (item.read ? item : { ...item, read: true }));
}

/** Semantic icon + tone per notification type (DESIGN-SYSTEM.md, learning-hub#272). */
export const TYPE_ICON: Record<NotificationItem['type'], { icon: IconName; tone: Tone }> = {
  review_completed: { icon: 'done', tone: 'success' },
  review_requested: { icon: 'review', tone: 'brand' },
  track_published: { icon: 'track', tone: 'info' },
  review_message: { icon: 'comment', tone: 'info' },
  review_thanks: { icon: 'thanks', tone: 'warning' },
  content_report: { icon: 'report', tone: 'warning' },
  mentor_assignment: { icon: 'mentoring', tone: 'info' },
  study_reminder: { icon: 'lesson', tone: 'brand' },
  qa_reply: { icon: 'qa', tone: 'info' },
  peer_review: { icon: 'peerReview', tone: 'info' },
  mentor_application: { icon: 'mentorPath', tone: 'brand' },
};
