import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { InlineText } from './InlineText';

// learning-hub#71: quiz text used to show [chữ](url) as typed; it must become a link.
const render = (text: string) => renderToStaticMarkup(createElement(InlineText, { text }));

describe('InlineText', () => {
  it('shows a https link as a clickable link that opens in a new tab', () => {
    const html = render('Xem [tài liệu](https://docs.docker.com/) để biết thêm.');
    expect(html).toContain(
      '<a href="https://docs.docker.com/" target="_blank" rel="noopener noreferrer"',
    );
    expect(html).toContain('>tài liệu</a>');
    expect(html).not.toContain('[tài liệu]');
  });

  it('keeps code and a link side by side', () => {
    const html = render('Dùng `git rebase` theo [hướng dẫn](https://git-scm.com/docs)');
    expect(html).toContain('<code class="inline-code">git rebase</code>');
    expect(html).toContain('href="https://git-scm.com/docs"');
  });

  it('keeps only the text of a link with an unsafe address', () => {
    const html = render('Bấm [đây](javascript:alert(1))');
    expect(html).not.toContain('<a ');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('đây');
  });
});
