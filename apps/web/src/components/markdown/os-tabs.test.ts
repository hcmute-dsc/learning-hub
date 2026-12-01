import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';
import { resolveOs } from './os-choice';
import {
  detectOs,
  groupOsFences,
  osLabel,
  parseOsAttribute,
  parseOsMeta,
  pickTab,
  tabsOf,
  type MdastNode,
} from './os-tabs';

// learning-hub#181: commands that differ by OS show as tabs "Windows | macOS | Linux".

const render = (source: string) => renderToStaticMarkup(createElement(Markdown, { source }));

describe('parseOsMeta', () => {
  it('reads one OS or a comma list, in the site order', () => {
    expect(parseOsMeta('os=windows')).toEqual(['windows']);
    expect(parseOsMeta('os=linux,macos')).toEqual(['macos', 'linux']);
    expect(parseOsMeta('title="x" os=macos')).toEqual(['macos']);
  });

  it('is null without os= or without a known value', () => {
    expect(parseOsMeta(null)).toBeNull();
    expect(parseOsMeta('title="x"')).toBeNull();
    expect(parseOsMeta('os=dos')).toBeNull();
    expect(parseOsMeta('os=Windows')).toBeNull();
    expect(parseOsMeta('kos=linux')).toBeNull();
  });

  it('drops unknown values next to known ones (the validator reports them)', () => {
    expect(parseOsMeta('os=windows,dos')).toEqual(['windows']);
    expect(parseOsAttribute('macos,linux,dos')).toEqual(['macos', 'linux']);
    expect(parseOsAttribute(undefined)).toEqual([]);
  });

  it('labels a block with its OS names', () => {
    expect(osLabel(['macos', 'linux'])).toBe('macOS, Linux');
  });
});

describe('detectOs', () => {
  it('prefers userAgentData.platform', () => {
    expect(detectOs({ userAgentData: { platform: 'Windows' }, userAgent: 'X11; Linux' })).toBe(
      'windows',
    );
  });

  it('falls back to the user agent', () => {
    const ua = (userAgent: string) => detectOs({ userAgent });
    expect(ua('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(ua('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)')).toBe('macos');
    expect(ua('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('macos');
    expect(ua('Mozilla/5.0 (X11; Ubuntu; Linux x86_64)')).toBe('linux');
    expect(ua('Mozilla/5.0 (Linux; Android 14)')).toBe('linux');
  });

  it('is null when nothing is known', () => {
    expect(detectOs(null)).toBeNull();
    expect(detectOs({ userAgent: 'curl/8.0' })).toBeNull();
  });
});

describe('resolveOs', () => {
  const mac = { userAgent: 'Macintosh' };
  it('uses the stored choice first, then the machine', () => {
    expect(resolveOs('linux', mac)).toBe('linux');
    expect(resolveOs(null, mac)).toBe('macos');
    expect(resolveOs('dos', mac)).toBe('macos');
  });
});

describe('tabsOf / pickTab', () => {
  const tabs = tabsOf([['windows'], ['macos', 'linux']]);

  it('makes one tab per OS in the site order, pointing at its block', () => {
    expect(tabs).toEqual([
      { os: 'windows', panel: 0 },
      { os: 'macos', panel: 1 },
      { os: 'linux', panel: 1 },
    ]);
    expect(tabsOf([['linux'], ['windows']]).map((t) => t.os)).toEqual(['windows', 'linux']);
  });

  it('keeps the first block when an OS is listed twice', () => {
    expect(tabsOf([['linux'], ['linux']])).toEqual([{ os: 'linux', panel: 0 }]);
  });

  it('opens the preferred OS, else the first tab', () => {
    expect(pickTab(tabs, 'linux')).toEqual({ os: 'linux', panel: 1 });
    expect(pickTab(tabsOf([['linux']]), 'windows')).toEqual({ os: 'linux', panel: 0 });
    expect(pickTab(tabs, null)?.os).toBe('windows');
    expect(pickTab([], 'linux')).toBeNull();
  });
});

describe('groupOsFences', () => {
  const code = (meta: string | null, lang = 'bash'): MdastNode => ({ type: 'code', lang, meta });
  const shape = (node: MdastNode): unknown =>
    node.type === 'code'
      ? `code:${node.meta ?? ''}`
      : node.type === 'osTab'
        ? {
            os: (node.data?.hProperties as { dataOs: string }).dataOs,
            of: node.children!.map(shape),
          }
        : { [node.type]: (node.children ?? []).map(shape) };

  it('groups adjacent os= fences, and only those', () => {
    const tree: MdastNode = {
      type: 'root',
      children: [
        code('os=windows', 'powershell'),
        code('os=macos,linux'),
        { type: 'paragraph', children: [] },
        code('os=linux'),
        code(null),
        code('os=windows', 'mermaid'),
      ],
    };
    groupOsFences(tree);
    expect(shape(tree)).toEqual({
      root: [
        {
          osTabs: [
            { os: 'windows', of: ['code:os=windows'] },
            { os: 'macos,linux', of: ['code:os=macos,linux'] },
          ],
        },
        { paragraph: [] },
        { osTabs: [{ os: 'linux', of: ['code:os=linux'] }] },
        'code:',
        'code:os=windows',
      ],
    });
  });

  it('groups fences inside list items and quotes', () => {
    const tree: MdastNode = {
      type: 'root',
      children: [{ type: 'listItem', children: [code('os=windows'), code('os=linux')] }],
    };
    groupOsFences(tree);
    expect(shape(tree)).toEqual({
      root: [
        {
          listItem: [
            {
              osTabs: [
                { os: 'windows', of: ['code:os=windows'] },
                { os: 'linux', of: ['code:os=linux'] },
              ],
            },
          ],
        },
      ],
    });
  });
});

describe('Markdown with os= fences', () => {
  const source = [
    'Gọi thử server:',
    '',
    '```powershell os=windows',
    'curl.exe http://localhost:8080',
    '```',
    '',
    '```bash os=macos,linux',
    'curl http://localhost:8080',
    '```',
  ].join('\n');

  it('renders every block with its OS label before JS runs, each with a copy button', () => {
    const html = render(source);
    expect(html).toContain('os-tabs');
    expect(html).not.toContain('role="tablist"');
    expect(html).toContain('>Windows</p>');
    expect(html).toContain('>macOS, Linux</p>');
    expect(html).toContain('curl.exe http://localhost:8080');
    expect(html.match(/aria-label="Chép đoạn code"/g)).toHaveLength(2);
  });

  it('still highlights each block', () => {
    const html = render('```bash os=linux\necho "hi" # chào\n```');
    expect(html).toContain('hljs language-bash');
    expect(html).toContain('<span class="hljs-string">&quot;hi&quot;</span>');
  });

  it('leaves fences without os= as they were', () => {
    const html = render('```bash\nls\n```');
    expect(html).not.toContain('os-tabs');
    expect(html).not.toContain('data-os');
    expect(html).toContain('<pre');
  });

  it('lets only known OS values through sanitize from raw HTML', () => {
    const html = render(
      '<div data-os-tabs><div data-os="windows" data-x="1">a</div><div data-os="dos">b</div></div>',
    );
    // The second block has no valid data-os left, so this is not a tab group.
    expect(html).not.toContain('class="os-tabs');
    expect(html).toContain('data-os="windows"');
    expect(html).not.toContain('data-os="dos"');
    expect(html).not.toContain('data-x');
  });
});
