import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SkipLink } from './SkipLink';

describe('SkipLink (#263)', () => {
  it('renders an accessible skip link fixed above the sticky header on focus', () => {
    const html = renderToStaticMarkup(createElement(SkipLink));
    expect(html).toContain('href="#main"');
    expect(html).toContain('sr-only');
    expect(html).toContain('focus:not-sr-only');
    expect(html).toContain('focus:fixed');
    expect(html).toContain('focus:z-50');
    expect(html).toContain('focus:bg-[var(--surface)]');
    expect(html).toContain('Bỏ qua tới nội dung');
  });
});
