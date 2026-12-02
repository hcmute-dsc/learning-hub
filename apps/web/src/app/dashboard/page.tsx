import type { Metadata } from 'next';
import type { Achievements, Me, SpacedReviewSummary, TrackProgress, WeeklyGoal } from '@hub/shared';
import { AchievementsCard } from '@/components/achievements/AchievementsCard';
import { CohortChipLink } from '@/components/cohort/CohortChipLink';
import { MyTracks } from '@/components/dashboard/MyTracks';
import { ReviewWidget } from '@/components/dashboard/ReviewWidget';
import { StartCards, type StartAction } from '@/components/dashboard/StartCards';
import { WelcomeHeader } from '@/components/dashboard/WelcomeHeader';
import {
  countItems,
  dashboardQuickLinks,
  encouragement,
  pickContinueTrack,
  setupReminders,
  startHeading,
} from '@/components/dashboard/dashboard';
import { itemHref } from '@/components/learn/links';
import { trackDocHref } from '@/components/track/track-docs';
import { WeeklyGoalCard } from '@/components/weekly-goal/WeeklyGoalCard';
import { api } from '@/lib/api';
import { loadMyCohortChips } from '@/lib/cohort';

export const metadata: Metadata = { title: 'Bảng điều khiển' };

/** Member home: one main action + enrolled tracks on the left, weekly widgets on the right. */
export default async function DashboardPage() {
  const [
    { data: me },
    { data: enrollments },
    { data: achievements },
    { data: weeklyGoal },
    cohorts,
    { data: review },
  ] = await Promise.all([
    api<{ data: Me }>('/auth/me'),
    api<{ data: TrackProgress[] }>('/me/enrollments'),
    // null when the member hid badges and streak in /settings (F12)
    api<{ data: Achievements | null }>('/me/achievements'),
    // same switch; the weekly goal leads, the daily streak stays below (learning-hub#135)
    api<{ data: WeeklyGoal | null }>('/me/weekly-goal'),
    loadMyCohortChips(),
    // "Ôn tập 5 phút" (learning-hub#141); enabled false when turned off in /settings
    api<{ data: SpacedReviewSummary }>('/me/spaced-review/summary'),
  ]);

  const current = pickContinueTrack(enrollments);
  const doneItems = enrollments.reduce((sum, t) => sum + countItems(t).done, 0);

  const primary: StartAction = current?.next
    ? {
        iconName: 'lesson',
        title: 'Tiếp tục học',
        description: `${current.title} · ${current.next.title}`,
        href: itemHref(current.next),
        cta: 'Học tiếp',
        percent: current.percent,
      }
    : {
        iconName: 'track',
        title: 'Bắt đầu với một lộ trình',
        description:
          'Chọn lộ trình phù hợp để có bài học ngắn, bài tập thực hành và tiến độ riêng.',
        href: '/tracks',
        cta: 'Xem lộ trình',
      };

  const reminders: StartAction[] = setupReminders(enrollments).map((track) => ({
    iconName: 'exercise',
    title: `Chuẩn bị máy cho ${track.title}`,
    description: 'Cài công cụ và tự kiểm tra máy của bạn trước bài đầu tiên.',
    href: trackDocHref(track.slug, 'setup'),
    cta: 'Mở trang Chuẩn bị máy',
  }));

  const quickLinks = dashboardQuickLinks(Boolean(current?.next));

  return (
    <div className="space-y-6 sm:space-y-8">
      <WelcomeHeader
        name={me.displayName}
        message={encouragement(enrollments, weeklyGoal?.done)}
        stats={{
          tracks: enrollments.length,
          doneItems,
          streak: achievements ? achievements.streak.current : null,
        }}
      />
      {cohorts.length > 0 && (
        <ul aria-label="Đợt học của bạn" className="flex flex-wrap gap-2">
          {cohorts.map((chip) => (
            <li key={chip.code} className="max-w-full">
              <CohortChipLink chip={chip} />
            </li>
          ))}
        </ul>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:gap-8">
        <div className="space-y-6 sm:space-y-8">
          <StartCards
            heading={startHeading(doneItems)}
            primary={primary}
            reminders={reminders}
            quickLinks={quickLinks}
          />
          <MyTracks enrollments={enrollments} />
        </div>
        <div className="space-y-6">
          {weeklyGoal && <WeeklyGoalCard goal={weeklyGoal} />}
          {review.enabled && <ReviewWidget summary={review} />}
          {achievements && <AchievementsCard achievements={achievements} />}
        </div>
      </div>
    </div>
  );
}
