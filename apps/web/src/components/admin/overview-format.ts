/** Pure helpers for the admin overview page (tested in overview-format.test.ts). */

/** 0 → "dưới 1 giờ", 5 → "5 giờ", 50 → "2 ngày 2 giờ", 48 → "2 ngày". */
export function waitLabel(hours: number): string {
  if (hours < 1) return 'dưới 1 giờ';
  if (hours < 24) return `${hours} giờ`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return rest ? `${days} ngày ${rest} giờ` : `${days} ngày`;
}

/** First 7 characters of a commit, like GitHub shows it. */
export function shortSha(sha: string): string {
  return sha.slice(0, 7);
}

/**
 * The review card gets the warning tone when its oldest waiting review is past the target
 * (72 hours, from the API). Nothing overdue keeps the normal card (learning-hub#340).
 */
export function reviewCardTone(oldest: { overTarget: boolean } | null): 'warning' | 'neutral' {
  return oldest?.overTarget ? 'warning' : 'neutral';
}

/** The one next step on the review card, said in words the mentor understands. */
export function reviewActionLabel(overdue: boolean): string {
  return overdue ? 'Mở hàng đợi và xử lý bài quá hạn trước' : 'Mở hàng đợi review';
}
