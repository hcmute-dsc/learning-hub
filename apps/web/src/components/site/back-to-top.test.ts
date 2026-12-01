import { describe, expect, it } from 'vitest';
import { showBackToTop } from './back-to-top';

describe('showBackToTop', () => {
  it('stays hidden near the top of the page', () => {
    expect(showBackToTop(0, 800)).toBe(false);
    expect(showBackToTop(1200, 800)).toBe(false);
  });

  it('shows after one and a half screens', () => {
    expect(showBackToTop(1201, 800)).toBe(true);
  });

  it('stays hidden when the viewport size is unknown', () => {
    expect(showBackToTop(5000, 0)).toBe(false);
  });
});
