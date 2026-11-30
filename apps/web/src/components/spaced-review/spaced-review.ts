import type { ProblemDetails, SpacedReviewAnswerResult } from '@hub/shared';

/**
 * Text rules of "Ôn tập 5 phút" (learning-hub#141), kept out of the components so they can be
 * unit tested (spaced-review.test.ts).
 */

export const SPACED_REVIEW_HREF = '/spaced-review';

/** Dashboard widget line under the title. */
export function dueText(dueCount: number): string {
  if (dueCount === 0) return 'Hôm nay không có thẻ nào cần ôn. Học thêm bài mới để có thẻ ôn.';
  return `${dueCount} thẻ cần ôn hôm nay, khoảng 5 phút.`;
}

/** "Ôn lại sau 3 ngày (thứ Sáu, 4/12)", the day in Vietnam time. */
export function nextReviewText(result: SpacedReviewAnswerResult): string {
  const day = new Date(`${result.nextDueOn}T00:00:00Z`);
  const date = day.toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    timeZone: 'UTC',
  });
  const when = result.intervalDays === 1 ? 'ngày mai' : `sau ${result.intervalDays} ngày`;
  return `Ôn lại ${when} (${date}).`;
}

/** End-of-session line: "Bạn nhớ 7/9 thẻ." */
export function sessionDoneText(correct: number, answered: number): string {
  if (answered === 0) return 'Chưa ôn thẻ nào.';
  return `Bạn nhớ ${correct}/${answered} thẻ. Thẻ quên sẽ quay lại vào ngày mai.`;
}

/**
 * The card can no longer be answered here: answered in another tab (409) or its quiz was
 * removed (404). The member moves on instead of being stuck on the card.
 */
export function canSkipAfter(problem: ProblemDetails | null): boolean {
  return problem?.status === 404 || problem?.status === 409;
}
