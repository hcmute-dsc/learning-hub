import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CodeBlock } from './CodeBlock';

describe('CodeBlock (#281)', () => {
  it('hides the copy button until hover only on devices with real hover, not by viewport width', () => {
    const html = renderToStaticMarkup(
      createElement(CodeBlock, {}, createElement('code', {}, 'SELECT 1;')),
    );
    expect(html).toContain('[@media(hover:hover)]:opacity-0');
    expect(html).not.toContain('sm:opacity-0');
    expect(html).toContain('Chép đoạn code');
  });
});
