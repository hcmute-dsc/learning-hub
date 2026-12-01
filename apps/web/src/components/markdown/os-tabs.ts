/**
 * Commands that differ by operating system (learning-hub#181). The author writes adjacent
 * fences with `os=` in the fence meta:
 *
 *   ```powershell os=windows        ```bash os=macos,linux
 *
 * remarkOsTabs groups them into one `<div data-os-tabs>` with one `<div data-os="…">` per
 * fence; Markdown.tsx turns that into OsTabs.tsx ("Windows | macOS | Linux"). The pure rules
 * live here and are tested in os-tabs.test.ts. The validator in @hub/content
 * (packages/content/src/markdown.ts) rejects unknown values and an OS listed twice in a group.
 */

export const OS_LIST = ['windows', 'macos', 'linux'] as const;
export type Os = (typeof OS_LIST)[number];

export const OS_LABEL: Record<Os, string> = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };

const isOs = (value: string): value is Os => (OS_LIST as readonly string[]).includes(value);

/**
 * The OSes of a fence meta (`os=macos,linux` → ['macos', 'linux']), in the site's order.
 * Null when there is no `os=` or no known value in it (the validator reports those).
 */
export function parseOsMeta(meta: string | null | undefined): Os[] | null {
  const match = /(?:^|\s)os=(\S+)/.exec(meta ?? '');
  if (!match) return null;
  const listed = match[1].split(',');
  const known = OS_LIST.filter((os) => listed.includes(os));
  return known.length > 0 ? known : null;
}

/** The value of `data-os` (`"macos,linux"`) back to a list; unknown values are dropped. */
export function parseOsAttribute(value: unknown): Os[] {
  if (typeof value !== 'string') return [];
  return value.split(',').filter(isOs);
}

/** "macOS, Linux": the label of a block when all blocks show (no JS yet). */
export function osLabel(list: readonly Os[]): string {
  return list.map((os) => OS_LABEL[os]).join(', ');
}

/** What the browser tells about itself; both are optional so tests can pass plain objects. */
export interface NavigatorHint {
  userAgentData?: { platform?: string } | null;
  userAgent?: string;
}

/**
 * The visitor's OS, from `navigator.userAgentData.platform` (Chromium) or else the user agent.
 * Phones count as the closest desktop OS (iOS → macOS, Android → Linux). Null if unknown.
 */
export function detectOs(nav: NavigatorHint | null | undefined): Os | null {
  const hint = `${nav?.userAgentData?.platform ?? ''} ${nav?.userAgent ?? ''}`.toLowerCase();
  if (/windows|win32|win64/.test(hint)) return 'windows';
  if (/mac|iphone|ipad|ios/.test(hint)) return 'macos';
  if (/linux|x11|cros|android/.test(hint)) return 'linux';
  return null;
}

export interface OsTab {
  os: Os;
  /** Index of the block shown for this OS */
  panel: number;
}

/**
 * One tab per OS that a block lists, in the site's order. If two blocks list the same OS
 * (the validator forbids it), the first one wins.
 */
export function tabsOf(blocks: readonly (readonly Os[])[]): OsTab[] {
  return OS_LIST.flatMap((os) => {
    const panel = blocks.findIndex((list) => list.includes(os));
    return panel === -1 ? [] : [{ os, panel }];
  });
}

/** The tab to open: the preferred OS if it has a tab, else the first tab. */
export function pickTab(tabs: readonly OsTab[], preferred: Os | null): OsTab | null {
  return tabs.find((t) => t.os === preferred) ?? tabs[0] ?? null;
}

// ------------------------------------------------------------------ remark plugin

export interface MdastNode {
  type: string;
  lang?: string | null;
  meta?: string | null;
  data?: Record<string, unknown>;
  children?: MdastNode[];
}

/**
 * remark plugin: wraps each run of adjacent `os=` fences (only blank lines between them, so
 * nothing else between them in the tree) into
 *
 *   <div data-os-tabs><div data-os="windows"><pre>…</pre></div>…</div>
 *
 * Runs before rehype-sanitize, which allows exactly these two attributes on <div>
 * (Markdown.tsx). The fences stay normal `code` nodes, so rehype-highlight still colors them.
 */
export function remarkOsTabs() {
  return (tree: MdastNode) => {
    groupOsFences(tree);
  };
}

export function groupOsFences(node: MdastNode): void {
  if (!node.children) return;
  const children: MdastNode[] = [];
  let run: MdastNode | null = null;
  for (const child of node.children) {
    const os = child.type === 'code' && child.lang !== 'mermaid' ? parseOsMeta(child.meta) : null;
    if (!os) {
      run = null;
      children.push(child);
      groupOsFences(child);
      continue;
    }
    if (!run) {
      run = {
        type: 'osTabs',
        data: { hName: 'div', hProperties: { dataOsTabs: '' } },
        children: [],
      };
      children.push(run);
    }
    run.children!.push({
      type: 'osTab',
      data: { hName: 'div', hProperties: { dataOs: os.join(',') } },
      children: [child],
    });
  }
  node.children = children;
}
