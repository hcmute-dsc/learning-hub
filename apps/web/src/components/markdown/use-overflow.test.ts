import { describe, expect, it } from 'vitest';
import { overflowsX, scrollRegionProps } from './use-overflow';

describe('overflowsX', () => {
  it('is true when the content is wider than the box', () => {
    expect(overflowsX(640, 343)).toBe(true);
  });

  it('is false when the content fits', () => {
    expect(overflowsX(343, 343)).toBe(false);
    expect(overflowsX(200, 343)).toBe(false);
  });

  it('ignores 1px of rounding', () => {
    expect(overflowsX(344, 343)).toBe(false);
    expect(overflowsX(345, 343)).toBe(true);
  });
});

describe('scrollRegionProps (learning-hub#211)', () => {
  it('omits tabIndex and region role when content does not overflow', () => {
    expect(scrollRegionProps(false, 'Bảng dữ liệu')).toEqual({});
  });

  it('adds tabIndex and named region role only when content overflows', () => {
    expect(scrollRegionProps(true, 'Bảng dữ liệu')).toEqual({
      tabIndex: 0,
      role: 'region',
      'aria-label': 'Bảng dữ liệu',
    });
  });
});
