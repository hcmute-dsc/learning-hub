import { hasNews, type ClubDigestStatus } from '@hub/shared';

/** Pure helpers for the club digest on /admin/leaderboard (tested in club-digest.test.ts). */

export const DIGEST_STATE_LABEL: Record<ClubDigestStatus['state'], string> = {
  not_posted: 'Chưa đăng',
  posting: 'Đang đăng…',
  posted: 'Đã đăng trên Discord',
};

/** Add or remove one member from the hidden list. */
export function toggleHidden(hiddenUserIds: string[], userId: string): string[] {
  return hiddenUserIds.includes(userId)
    ? hiddenUserIds.filter((id) => id !== userId)
    : [...hiddenUserIds, userId];
}

/** Which button the admin gets: "Đăng bản tin" until it is on Discord, then "Cập nhật". */
export function digestActions(
  status: ClubDigestStatus,
  hiddenUserIds: string[],
): { canPost: boolean; canUpdate: boolean; hint: string | null } {
  if (!status.enabled) {
    return { canPost: false, canUpdate: false, hint: 'Chưa cấu hình webhook kênh CLB.' };
  }
  if (status.state === 'posting') {
    return { canPost: false, canUpdate: false, hint: 'Bản tin đang được đăng, tải lại sau.' };
  }
  const news = hasNews(status.preview, hiddenUserIds);
  const hint = news ? null : 'Tuần trước chưa có gì để đưa vào bản tin.';
  return status.state === 'posted'
    ? { canPost: false, canUpdate: news, hint }
    : { canPost: news, canUpdate: false, hint };
}
