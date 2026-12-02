import { describe, expect, it } from 'vitest';
import {
  plainInlineMarkdown,
  splitInlineMarkdown,
  splitInlineMarkdownWithoutLinks,
} from './inline-markdown';

describe('splitInlineMarkdown', () => {
  it('keeps plain text as one part', () => {
    expect(splitInlineMarkdown('Học Docker từ con số 0.')).toEqual([
      { kind: 'text', text: 'Học Docker từ con số 0.' },
    ]);
  });

  it('turns a site path into an internal link', () => {
    expect(splitInlineMarkdown('Học tiếp [Docker nâng cao](/tracks/docker-intermediate).')).toEqual(
      [
        { kind: 'text', text: 'Học tiếp ' },
        {
          kind: 'link',
          text: 'Docker nâng cao',
          href: '/tracks/docker-intermediate',
          external: false,
        },
        { kind: 'text', text: '.' },
      ],
    );
  });

  it('marks https links as external', () => {
    expect(splitInlineMarkdown('[Docker docs](https://docs.docker.com/)')).toEqual([
      { kind: 'link', text: 'Docker docs', href: 'https://docs.docker.com/', external: true },
    ]);
  });

  it('keeps only the text of unsafe links', () => {
    for (const href of ['javascript:void0', '//evil.example', 'http://x.example', 'tracks/x']) {
      expect(splitInlineMarkdown(`[bấm](${href})`)).toEqual([{ kind: 'text', text: 'bấm' }]);
    }
  });

  it('handles code and links together', () => {
    expect(
      splitInlineMarkdown('Track `actions-docker`: xem [ở đây](/tracks/actions-docker)'),
    ).toEqual([
      { kind: 'text', text: 'Track ' },
      { kind: 'code', text: 'actions-docker' },
      { kind: 'text', text: ': xem ' },
      { kind: 'link', text: 'ở đây', href: '/tracks/actions-docker', external: false },
    ]);
  });

  it('leaves broken link syntax as written', () => {
    expect(splitInlineMarkdown('[không đóng](/tracks/x')).toEqual([
      { kind: 'text', text: '[không đóng](/tracks/x' },
    ]);
    expect(splitInlineMarkdown('[có khoảng trắng](/tracks/a b)')).toEqual([
      { kind: 'text', text: '[có khoảng trắng](/tracks/a b)' },
    ]);
  });

  it('returns no parts for an empty string', () => {
    expect(splitInlineMarkdown('')).toEqual([]);
  });

  it('unescapes escaped pipes in plain text but keeps code verbatim', () => {
    expect(splitInlineMarkdown('nối chuỗi \\|\\| và `a \\| b`')).toEqual([
      { kind: 'text', text: 'nối chuỗi || và ' },
      { kind: 'code', text: 'a \\| b' },
    ]);
  });
});

describe('plainInlineMarkdown', () => {
  it('drops link and code syntax but keeps the words', () => {
    expect(
      plainInlineMarkdown(
        'Học track gộp [GitHub Actions và Docker](/tracks/actions-docker) (`actions-docker`).',
      ),
    ).toBe('Học track gộp GitHub Actions và Docker (actions-docker).');
  });

  it('leaves text without Markdown unchanged', () => {
    expect(plainInlineMarkdown('Không có gì đặc biệt')).toBe('Không có gì đặc biệt');
  });
});

// learning-hub#171: a lesson summary sits inside the outline row, which is a link itself.
describe('splitInlineMarkdownWithoutLinks', () => {
  it('keeps code and turns links into text joined with the words around them', () => {
    expect(
      splitInlineMarkdownWithoutLinks(
        'Dùng `SELECT`, xem [bảng mẫu](/tracks/sql) và [docs](https://x.io).',
      ),
    ).toEqual([
      { kind: 'text', text: 'Dùng ' },
      { kind: 'code', text: 'SELECT' },
      { kind: 'text', text: ', xem bảng mẫu và docs.' },
    ]);
  });

  it('leaves text without links as splitInlineMarkdown does', () => {
    const text = 'Lệnh `git init` tạo kho.';
    expect(splitInlineMarkdownWithoutLinks(text)).toEqual(splitInlineMarkdown(text));
  });

  it('gives nothing for an empty summary', () => {
    expect(splitInlineMarkdownWithoutLinks('')).toEqual([]);
  });
});
