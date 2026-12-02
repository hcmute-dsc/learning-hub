import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { githubSlug } from './heading-ids';
import { Markdown } from './Markdown';

describe('githubSlug (learning-hub#204)', () => {
  it('keeps Vietnamese letters and strips punctuation like GitHub', () => {
    expect(githubSlug('Chạy song song (Gather)')).toBe('chạy-song-song-gather');
    expect(githubSlug('Đọc một cây plan')).toBe('đọc-một-cây-plan');
    expect(githubSlug('Câu SELECT đầu tiên')).toBe('câu-select-đầu-tiên');
    expect(githubSlug('1. Mục tiêu')).toBe('1-mục-tiêu');
  });
});

describe('Markdown heading ids and duplicate leading title (#204, #208)', () => {
  it('adds GitHub-style heading ids without sanitize user-content- prefix and dedupes duplicates', () => {
    const html = renderToStaticMarkup(
      createElement(Markdown, {
        source: '## Chạy song song (Gather)\n\n## Ví dụ\n\n### Ví dụ',
      }),
    );
    expect(html).toContain('<h3 id="chạy-song-song-gather">Chạy song song (Gather)</h3>');
    expect(html).toContain('<h3 id="ví-dụ">Ví dụ</h3>');
    expect(html).toContain('<h4 id="ví-dụ-1">Ví dụ</h4>');
    expect(html).not.toContain('user-content-');
  });

  it('drops a leading # heading when it matches the page title, and keeps a different one (#208)', () => {
    const stripped = renderToStaticMarkup(
      createElement(Markdown, {
        source: '# Gửi tin nhắn đầu tiên bằng curl\n\n## Chuẩn bị\n\nNội dung.',
        pageTitle: 'Gửi tin nhắn đầu tiên bằng curl',
      }),
    );
    expect(stripped).not.toContain('Gửi tin nhắn đầu tiên bằng curl');
    expect(stripped).toContain('<h3 id="chuẩn-bị">Chuẩn bị</h3>');

    const kept = renderToStaticMarkup(
      createElement(Markdown, {
        source: '# Tổng quan khác\n\nNội dung.',
        pageTitle: 'Gửi tin nhắn đầu tiên bằng curl',
      }),
    );
    expect(kept).toContain('<h2 id="tổng-quan-khác">Tổng quan khác</h2>');
  });
});
