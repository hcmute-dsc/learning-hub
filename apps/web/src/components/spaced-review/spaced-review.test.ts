import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@hub/shared';
import { canSkipAfter, dueText, nextReviewText, sessionDoneText } from './spaced-review';

describe('dueText', () => {
  it('says how many cards are due, or what to do when none is', () => {
    expect(dueText(7)).toBe('7 thẻ cần ôn hôm nay, khoảng 5 phút.');
    expect(dueText(0)).toContain('không có thẻ nào');
  });
});

describe('nextReviewText', () => {
  it('says tomorrow for one day and the weekday of the due day', () => {
    const text = nextReviewText({ correct: false, intervalDays: 1, nextDueOn: '2026-12-02' });
    expect(text.startsWith('Ôn lại ngày mai (')).toBe(true);
    expect(text).toContain('2/12');
  });

  it('counts the days for longer intervals', () => {
    const text = nextReviewText({ correct: true, intervalDays: 21, nextDueOn: '2026-12-22' });
    expect(text.startsWith('Ôn lại sau 21 ngày (')).toBe(true);
  });
});

describe('sessionDoneText', () => {
  it('sums up the session', () => {
    expect(sessionDoneText(7, 9)).toContain('7/9');
    expect(sessionDoneText(0, 0)).toBe('Chưa ôn thẻ nào.');
  });
});

describe('canSkipAfter', () => {
  const problem = (status: number): ProblemDetails => ({
    type: 'about:blank',
    title: 'x',
    status,
    code: 'CONFLICT',
  });

  it('lets the member move on when the card was answered in another tab or is gone', () => {
    expect(canSkipAfter(problem(409))).toBe(true);
    expect(canSkipAfter(problem(404))).toBe(true);
  });

  it('keeps the card on other errors so the member can retry', () => {
    expect(canSkipAfter(problem(500))).toBe(false);
    expect(canSkipAfter(null)).toBe(false);
  });
});
