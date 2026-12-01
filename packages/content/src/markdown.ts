import type { ContentIssue } from './types';

export const MAX_MARKDOWN_BYTES = 200 * 1024;

/**
 * Raw HTML that could run code in the reader's browser. Checked only OUTSIDE code,
 * because an HTML/JS lesson must be able to show `<script>` inside a code block.
 */
const FORBIDDEN_HTML = [
  /<script\b/i,
  /<iframe\b/i,
  /javascript:/i,
  /<[a-z][^>]*\son\w+\s*=/i, // inline event handler, e.g. <img onerror=...>
];

/** Remove fenced blocks (``` or ~~~) and inline code (`x` or ``x``). */
function removeCode(markdown: string): string {
  return markdown
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, '')
    .replace(/``[^\n]*?``/g, '')
    .replace(/`[^`\n]*`/g, '');
}

/** Size limit + forbidden HTML. Adds issues; never throws. */
export function checkMarkdown(path: string, markdown: string, issues: ContentIssue[]): void {
  if (Buffer.byteLength(markdown, 'utf8') > MAX_MARKDOWN_BYTES) {
    issues.push({ path, message: `markdown is larger than ${MAX_MARKDOWN_BYTES / 1024} KB` });
  }
  const prose = removeCode(markdown);
  for (const pattern of FORBIDDEN_HTML) {
    if (pattern.test(prose)) {
      issues.push({ path, message: `raw HTML/script is not allowed (${pattern.source})` });
    }
  }
  for (const message of findOsFenceProblems(markdown)) issues.push({ path, message });
}

/** Values of `os=` in a fence meta (CONTENT-SPECIFICATION, learning-hub#181). */
export const FENCE_OS = ['windows', 'macos', 'linux'] as const;

/**
 * Fences with `os=` (```bash os=macos,linux): adjacent ones, with only blank lines between,
 * show as one tab group "Windows | macOS | Linux" on the hub (apps/web os-tabs.ts). Each value
 * must be one of FENCE_OS, and an OS may appear in only one block of a group (else one block
 * could never be shown).
 */
export function findOsFenceProblems(markdown: string): string[] {
  const problems: string[] = [];
  let open: { char: string; length: number } | null = null;
  let group: Set<string> | null = null; // OSes of the group being read; null outside a group
  let lastWasOs = false; // the latest fence had os=
  let gap = false; // only blank lines since that fence closed

  for (const line of markdown.split(/\r?\n/)) {
    if (open) {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(line);
      if (close && close[1][0] === open.char && close[1].length >= open.length) {
        open = null;
        gap = true;
      }
      continue;
    }
    const fence = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!fence) {
      if (line.trim() !== '') gap = false;
      continue;
    }
    open = { char: fence[1][0], length: fence[1].length };
    const os = /(?:^|\s)os=(\S*)/.exec(fence[2]);
    if (!os) {
      lastWasOs = false;
      continue;
    }
    if (!(lastWasOs && gap && group)) group = new Set();
    lastWasOs = true;
    const where = `fence "${line.trim()}"`;
    for (const value of os[1].split(',')) {
      if (!(FENCE_OS as readonly string[]).includes(value)) {
        problems.push(`${where}: os "${value}" is not one of ${FENCE_OS.join(', ')}`);
      } else if (group.has(value)) {
        problems.push(
          `${where}: ${value} already has a block in this group; give each OS one block`,
        );
      } else {
        group.add(value);
      }
    }
  }
  return problems;
}

/** Split `---\n<yaml>\n---\n<body>`. `data` is null when there is no front matter. */
export function splitFrontMatter(text: string): { data: string | null; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  return match ? { data: match[1], body: text.slice(match[0].length) } : { data: null, body: text };
}
