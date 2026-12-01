import { hasNews, type ClubDigestStatus, type ProblemDetails } from '@hub/shared';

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
  if (status.state === 'posted' && !status.editable) {
    return {
      canPost: false,
      canUpdate: false,
      hint: 'Bản tin đã lên Discord nhưng không lưu được liên kết bài, nên không sửa được ở đây. Cần sửa thì sửa thẳng trên Discord.',
    };
  }
  const news = hasNews(status.preview, hiddenUserIds);
  const hint = news ? null : 'Tuần trước chưa có gì để đưa vào bản tin.';
  return status.state === 'posted'
    ? { canPost: false, canUpdate: news, hint }
    : { canPost: news, canUpdate: false, hint };
}

/**
 * True when the API refused because last week is no longer the week the admin previewed
 * (409 on `weekId`, learning-hub#153). The page reloads the new week; the admin checks it
 * again before posting.
 */
export function isWeekChanged(problem: ProblemDetails | null): boolean {
  return problem?.status === 409 && (problem.errors ?? []).some((e) => e.path === 'weekId');
}

export const WEEK_CHANGED_MESSAGE =
  'Đã sang tuần mới nên bản tin bạn vừa xem không còn đúng. Trang đã tải bản tin của tuần mới: xem lại rồi bấm đăng.';
