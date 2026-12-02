import type { ActivityDay, MemberProfile, Role } from '@hub/shared';
import type { IconName } from '@/components/ui/icon-meanings';

/** Pure helpers for the member profile page (tested in profile.test.ts). */

export interface ProfileStatTile {
  icon: IconName;
  value: number;
  label: string;
  hint?: string;
}

/**
 * Four profile stat tiles (#271). Active days belong with the streak (or as their own tile
 * when achievements are hidden), never under "Lộ trình hoàn thành".
 */
export function profileStatTiles(
  stats: MemberProfile['stats'],
  achievements: MemberProfile['achievements'],
): ProfileStatTile[] {
  const first: ProfileStatTile = achievements
    ? {
        icon: 'streak',
        value: achievements.streak.current,
        label: 'Chuỗi ngày học',
        hint: `Dài nhất ${achievements.streak.longest} ngày · ${stats.activeDays} ngày có học`,
      }
    : { icon: 'calendar', value: stats.activeDays, label: 'Ngày có học' };

  return [
    first,
    { icon: 'lesson', value: stats.lessonsCompleted, label: 'Bài học đã xong' },
    { icon: 'exercise', value: stats.exercisesCompleted, label: 'Bài tập hoàn thành' },
    { icon: 'track', value: stats.tracksCompleted, label: 'Lộ trình hoàn thành' },
  ];
}

export interface ActiveDayEntry {
  date: string;
  label: string;
  count: number;
}

/** Days with activity, newest first, for the screen-reader & keyboard "Xem theo ngày" list (#283). */
export function activeDayEntries(days: ActivityDay[]): ActiveDayEntry[] {
  return [...days]
    .filter((d) => d.count > 0)
    .reverse()
    .map((d) => ({ date: d.date, label: formatDay(d.date), count: d.count }));
}

export const ROLE_LABEL: Record<Role, string> = {
  member: 'Thành viên',
  mentor: 'Mentor',
  content_maintainer: 'Biên tập nội dung',
  admin: 'Ban chủ nhiệm',
};

/** Roles worth a badge: every member has "member", so it only shows when it is the only role. */
export function visibleRoles(roles: Role[]): Role[] {
  const extra = roles.filter((r) => r !== 'member');
  return extra.length ? extra : roles;
}

/** 0–4 shade for one day of the activity grid, like GitHub's contribution graph. */
export function activityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

/**
 * Days grouped into weeks (Monday first) for the grid columns. The API starts the list
 * on a Monday; the last week may be shorter because days after today are left out.
 */
export function toWeeks(days: ActivityDay[]): ActivityDay[][] {
  const weeks: ActivityDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks;
}

/** "2026-11-17" → "17/11/2026" (dates from the API are already Vietnam days). */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** ISO date-time → "tháng 11/2026", for "Tham gia tháng 11/2026". */
export function formatMonth(iso: string): string {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    month: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(new Date(iso));
  const month = parts.find((p) => p.type === 'month')?.value;
  const year = parts.find((p) => p.type === 'year')?.value;
  return `tháng ${month}/${year}`;
}
