import type { CommunitySolutions, ShareableSourceType } from '@hub/shared';

/**
 * Pure helpers for "Lời giải cộng đồng" (learning-hub#40), tested in community-format.test.ts.
 */

/** Text of the link to one shared solution. */
export const SOLUTION_LINK_LABEL: Record<ShareableSourceType, string> = {
  github_pr: 'Xem pull request',
  github_commit: 'Xem commit',
  link: 'Xem bài làm',
};

/** "Lời giải cộng đồng (3)", counting every member who shares one. */
export function communityTitle(total: number): string {
  return total > 0 ? `Lời giải cộng đồng (${total})` : 'Lời giải cộng đồng';
}

/** The line under the heading: why it is locked, or what to do when the list is empty. */
export function communityNote(view: Pick<CommunitySolutions, 'unlocked' | 'total'>): string {
  if (!view.unlocked) {
    return view.total > 0
      ? `${view.total} bạn đã chia sẻ lời giải. Hoàn thành bài này để xem, để không lộ đáp án trước khi bạn tự làm.`
      : 'Hoàn thành bài này để xem lời giải các bạn khác chia sẻ.';
  }
  return view.total > 0
    ? 'Lời giải các bạn chọn chia sẻ, mới nhất trước. Mỗi bạn hiện bài nộp mới nhất.'
    : 'Chưa có ai chia sẻ lời giải. Bật "Chia sẻ lời giải" ở bài nộp đã hoàn thành của bạn để làm người đầu tiên.';
}
