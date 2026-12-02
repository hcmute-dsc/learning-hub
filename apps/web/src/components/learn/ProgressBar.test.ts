import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ProgressBar, progressBarTone } from './ProgressBar';

describe('progressBarTone & ProgressBar (#252)', () => {
  it('uses brand while in progress and switches to success at 100%', () => {
    expect(progressBarTone(0)).toBe('brand');
    expect(progressBarTone(50)).toBe('brand');
    expect(progressBarTone(99.4)).toBe('brand');
    expect(progressBarTone(99.6)).toBe('success');
    expect(progressBarTone(100)).toBe('success');
  });

  it('renders bg-success-solid when 100% completed and bg-brand-solid otherwise', () => {
    expect(
      renderToStaticMarkup(createElement(ProgressBar, { percent: 100, label: 'Tiến độ' })),
    ).toContain('bg-success-solid');
    expect(
      renderToStaticMarkup(createElement(ProgressBar, { percent: 40, label: 'Tiến độ' })),
    ).toContain('bg-brand-solid');
  });
});
