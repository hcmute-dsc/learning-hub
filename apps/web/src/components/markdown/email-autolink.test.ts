import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';

describe('remarkNoEmailAutolinks (learning-hub#210)', () => {
  it('keeps bare emails in tables and prose as plain text, not mailto: links', () => {
    const html = renderToStaticMarkup(
      createElement(Markdown, {
        source: [
          '| tên | email |',
          '| --- | --- |',
          '| Cường | cuong.le@example.com |',
          '',
          'Ví dụ dữ liệu: hung.bui@example.org',
        ].join('\n'),
      }),
    );
    expect(html).toContain('<td>cuong.le@example.com</td>');
    expect(html).toContain('hung.bui@example.org');
    expect(html).not.toContain('mailto:');
  });

  it('still allows explicit angle-bracket, markdown mailto, and https links', () => {
    const html = renderToStaticMarkup(
      createElement(Markdown, {
        source:
          'Liên hệ <club@example.com> hoặc [gửi mail](mailto:help@example.com) và https://example.com',
      }),
    );
    expect(html).toContain('href="mailto:club@example.com"');
    expect(html).toContain('href="mailto:help@example.com"');
    expect(html).toContain('href="https://example.com"');
  });
});
