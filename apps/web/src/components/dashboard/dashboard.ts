import type { TrackProgress } from '@hub/shared';
import type { IconName } from '@/components/ui/icon-meanings';
import { CLUB_LINKS } from '@/lib/club';

/**
 * Pure rules for the dashboard (USER-FLOWS §2), kept out of the components so they can
 * be unit tested (dashboard.test.ts).
 */

export interface QuickLink {
  iconName: IconName;
  label: string;
  href: string;
  external?: boolean;
}

/** Lessons + exercises of one enrolled track, done and total. */
export function countItems(track: TrackProgress): { done: number; total: number } {
  return {
    done: track.lessons.done + track.exercises.done,
    total: track.lessons.total + track.exercises.total,
  };
}

/**
 * The track behind the "Tiếp tục học" card (#245): an active track that still has a next item,
 * preferring one the member already started (percent > 0), then the most recently active (or
 * enrolled). null when there is nothing to continue.
 */
export function pickContinueTrack(
  enrollments: (TrackProgress & { lastActivityAt?: string | null })[],
): TrackProgress | null {
  let best: (TrackProgress & { lastActivityAt?: string | null }) | null = null;
  for (const track of enrollments) {
    if (track.status !== 'active' || !track.next) continue;
    if (!best || isBetterToContinue(track, best)) best = track;
  }
  return best;
}

function isBetterToContinue(
  a: TrackProgress & { lastActivityAt?: string | null },
  b: TrackProgress & { lastActivityAt?: string | null },
): boolean {
  const aStarted = a.percent > 0;
  const bStarted = b.percent > 0;
  if (aStarted !== bStarted) return aStarted;
  const aTime = a.lastActivityAt ?? a.enrolledAt;
  const bTime = b.lastActivityAt ?? b.enrolledAt;
  return aTime > bTime;
}

/**
 * Tracks whose "Chuẩn bị máy" page the member should open first (learning-hub#44, #258):
 * active, the track has docs/setup.md, and nothing is done yet, which is the case right after
 * enrolling. Once the member finishes a first item the reminder goes away. Newest first.
 */
export function setupReminders(enrollments: TrackProgress[]): TrackProgress[] {
  return enrollments
    .filter((t) => t.status === 'active' && t.hasSetup && countItems(t).done === 0)
    .sort((a, b) => b.enrolledAt.localeCompare(a.enrolledAt));
}

/** Section heading above the primary action card (#245): changes once the member has progress. */
export function startHeading(doneItems: number): string {
  return doneItems === 0 ? 'Bắt đầu từ đâu' : 'Bước tiếp theo';
}

/**
 * Factual summary line under the welcome title (#245): uses "bài" (never "mục") and avoids
 * cliché pep-talk copy.
 */
export function encouragement(enrollments: TrackProgress[], weeklyDone?: number): string {
  if (enrollments.length === 0) {
    return 'Chọn lộ trình đầu tiên để bắt đầu học bằng cách làm.';
  }
  if (enrollments.every((t) => t.status === 'completed')) {
    return `Đã hoàn thành toàn bộ ${enrollments.length} lộ trình đã tham gia.`;
  }
  let done = 0;
  for (const track of enrollments) done += countItems(track).done;
  if (done === 0) {
    return `Đã tham gia ${enrollments.length} lộ trình. Mở bài đầu tiên để bắt đầu.`;
  }
  if (weeklyDone && weeklyDone > 0) {
    return `Tuần này: ${weeklyDone} bài · Tổng ${done} bài trên ${enrollments.length} lộ trình.`;
  }
  return `Đã hoàn thành ${done} bài trên ${enrollments.length} lộ trình.`;
}

/** Secondary quick links under the primary action block (#245, #259). */
export function dashboardQuickLinks(hasContinueTrack: boolean): QuickLink[] {
  return [
    ...(hasContinueTrack
      ? [{ iconName: 'track' as const, label: 'Khám phá lộ trình', href: '/tracks' }]
      : []),
    { iconName: 'roadmap', label: 'Bản đồ học', href: '/roadmap' },
    {
      iconName: 'mentoring',
      label: 'Chương trình kèm cặp (Mentoring) của CLB',
      href: CLUB_LINKS.mentoring,
      external: true,
    },
    { iconName: 'pullRequest', label: 'Đóng góp nội dung', href: CLUB_LINKS.contribute },
  ];
}
