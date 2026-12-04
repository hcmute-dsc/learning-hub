import { describe, expect, it } from 'vitest';
import { reviewActionLabel, reviewCardTone, shortSha, waitLabel } from './overview-format';

describe('reviewCardTone', () => {
  it('warns only when the oldest review is past the target', () => {
    expect(reviewCardTone({ overTarget: true })).toBe('warning');
    expect(reviewCardTone({ overTarget: false })).toBe('neutral');
    expect(reviewCardTone(null)).toBe('neutral');
  });
});

describe('reviewActionLabel', () => {
  it('asks for the overdue reviews first when there are some', () => {
    expect(reviewActionLabel(true)).toBe('Mở hàng đợi và xử lý bài quá hạn trước');
    expect(reviewActionLabel(false)).toBe('Mở hàng đợi review');
  });
});

describe('waitLabel', () => {
  it('reads hours under a day and days above', () => {
    expect(waitLabel(0)).toBe('dưới 1 giờ');
    expect(waitLabel(5)).toBe('5 giờ');
    expect(waitLabel(24)).toBe('1 ngày');
    expect(waitLabel(50)).toBe('2 ngày 2 giờ');
  });
});

describe('shortSha', () => {
  it('keeps seven characters', () => {
    expect(shortSha('0123456789abcdef')).toBe('0123456');
  });
});
