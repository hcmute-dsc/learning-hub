import { describe, expect, it } from 'vitest';
import { findBrokenLinks, githubSlug, headingAnchors, markdownLinks } from './links';

const T = 'tracks/git';
const LESSON = `${T}/modules/01-start/lessons/02-setup.md`;
const SETUP = `${T}/docs/setup.md`;

const SETUP_MD = [
  '# Chuẩn bị máy',
  '## 1. Mở Terminal',
  '## 2. Cài `git`',
  '## Hỏi ở đâu?',
  '```bash',
  '# not a heading',
  '```',
  '## Hỏi ở đâu?',
].join('\n');

const files = (lesson: string, extra: Record<string, string> = {}) =>
  new Map<string, string>([[SETUP, SETUP_MD], [LESSON, lesson], ...Object.entries(extra)]);

describe('githubSlug (same cases as apps/web heading-ids.test.ts)', () => {
  it('keeps Vietnamese letters and drops punctuation', () => {
    expect(githubSlug('Chạy song song (Gather)')).toBe('chạy-song-song-gather');
    expect(githubSlug('2. Cài Git')).toBe('2-cài-git');
  });
});

describe('headingAnchors', () => {
  it('reads headings like the page shows them, skips code, numbers repeats', () => {
    expect([...headingAnchors(SETUP_MD)]).toEqual([
      'chuẩn-bị-máy',
      '1-mở-terminal',
      '2-cài-git',
      'hỏi-ở-đâu',
      'hỏi-ở-đâu-1',
    ]);
  });
});

describe('markdownLinks', () => {
  it('finds links, images and definitions but not code', () => {
    const md = 'a [x](a.md "t") ![i](<img 1.png>) `[c](no.md)`\n```\n[d](no2.md)\n```\n[ref]: b.md';
    expect(markdownLinks(md).map((l) => l.target)).toEqual(['a.md', 'img 1.png', 'b.md']);
  });
});

describe('findBrokenLinks (learning-hub#307)', () => {
  it('accepts links to existing files, folders and headings', () => {
    const md = [
      'Cài theo [mục 2 của Chuẩn bị máy](../../../docs/setup.md#2-cài-git).',
      'Xem [bài trước](01-intro.md), [thư mục](../../../setup/), [ở trên](#cài-đặt).',
      '## Cài đặt',
      'Encoded: [x](../../../docs/setup.md#2-c%C3%A0i-git). Web: [g](https://git-scm.com) [h](/roadmap)',
    ].join('\n');
    const all = [
      ...files(md).keys(),
      `${T}/modules/01-start/lessons/01-intro.md`,
      `${T}/setup/a.sql`,
    ];
    expect(findBrokenLinks(files(md), all)).toEqual([]);
  });

  it('reports a missing file with its line', () => {
    const issues = findBrokenLinks(files('x\nXem [bài](03-missing.md).'), []);
    expect(issues).toEqual([
      {
        path: LESSON,
        message: expect.stringContaining(
          `line 2: link "03-missing.md" points to ${T}/modules/01-start/lessons/03-missing.md`,
        ),
      },
    ]);
  });

  it('reports an anchor that matches no heading, in another page or the same one', () => {
    const md = '[a](../../../docs/setup.md#5-đăng-nhập)\n[b](#không-có)';
    const messages = findBrokenLinks(files(md)).map((i) => i.message);
    expect(messages).toHaveLength(2);
    expect(messages[0]).toContain(`${SETUP} has no heading with id "5-đăng-nhập"`);
    expect(messages[0]).toContain('2-cài-git');
    expect(messages[1]).toContain('this page has no heading with id "không-có"');
  });

  it('skips links that leave the track, and non-Markdown files when the file list is unknown', () => {
    const md = '[c](../../../../../CONTRIBUTING.md) [s](../../../setup/x.sql)';
    expect(findBrokenLinks(files(md))).toEqual([]);
    expect(findBrokenLinks(files(md), [])).toHaveLength(1);
  });
});
