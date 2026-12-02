import type { ContentIssue } from './types';

/**
 * Relative links inside a track's Markdown (CONTENT-SPECIFICATION §3.1d, learning-hub#307).
 *
 * The web turns `[mục 2](../../../docs/setup.md#2-cài-git)` into the Hub page of that file
 * (learning-hub#194, #209) and scrolls to the heading. Nothing checked those links, so
 * renaming a file or a heading broke them silently. Every relative link or image in a
 * track's `.md` files (outside code) must now point at a file or folder of the track, and
 * a `#anchor` (also `#anchor` alone, in the same page) must match a heading of the target.
 *
 * Links that leave `tracks/<slug>/` (e.g. the repo's CONTRIBUTING.md) cannot be checked:
 * only the tracks folder is read. They are skipped.
 */

/**
 * The `id` the web gives a heading: GitHub style, keeping Vietnamese letters
 * ("2. Cài Git" → "2-cài-git"). Same rule as `githubSlug` in
 * apps/web/src/components/markdown/heading-ids.ts: keep the two in step (same test cases
 * in both test files). Not shared through @hub/shared because track CI builds only this
 * package.
 */
export function githubSlug(text: string): string {
  return text
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');
}

/** Fenced blocks (``` or ~~~, also indented in lists) become empty lines: line numbers stay. */
function blankFences(markdown: string): string {
  return markdown.replace(/^([ \t]*)(```|~~~)[\s\S]*?^[ \t]*\2[^\n]*$/gm, (block) =>
    block.replace(/[^\n]/g, ''),
  );
}

const removeInlineCode = (line: string) => line.replace(/``[^\n]*?``|`[^`\n]*`/g, '');

/** Plain text of a heading line, as the rendered heading reads it. */
function headingText(raw: string): string {
  return raw
    .replace(/\s+#+\s*$/, '') // closing hashes
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links keep their text
    .replace(/<[^>]+>/g, '') // inline HTML
    .replace(/`+([^`]*)`+/g, '$1') // code keeps its text
    .replace(/(\*\*|__|\*|_|~~)(?=\S)([^\n]*?\S)\1/g, '$2'); // emphasis
}

/** Every heading id of a page, with `-1`, `-2`… for repeated headings, like the web. */
export function headingAnchors(markdown: string): Set<string> {
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  for (const line of blankFences(markdown).split('\n')) {
    const m = /^ {0,3}#{1,6}[ \t]+(.+)$/.exec(line);
    if (!m) continue;
    const base = githubSlug(headingText(m[1]));
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    ids.add(seen === 0 ? base : `${base}-${seen}`);
  }
  return ids;
}

export interface LinkRef {
  target: string;
  line: number;
}

/** `[x](t)`, `![x](t "title")`, `[x](<t>)` and `[x]: t` outside code. */
export function markdownLinks(markdown: string): LinkRef[] {
  const out: LinkRef[] = [];
  const lines = blankFences(markdown).split('\n');
  lines.forEach((raw, i) => {
    const line = removeInlineCode(raw);
    for (const m of line.matchAll(/\]\(\s*(?:<([^>]*)>|([^)\s]*))(?:\s+["'(][^)]*)?\)/g)) {
      out.push({ target: m[1] ?? m[2] ?? '', line: i + 1 });
    }
    const def = /^ {0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?/.exec(line);
    if (def) out.push({ target: def[1], line: i + 1 });
  });
  return out;
}

const HAS_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/** POSIX join of `dir` and a relative `target`; null when it climbs above the root. */
function resolve(dir: string, target: string): string | null {
  const parts = dir ? dir.split('/') : [];
  for (const seg of target.split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(seg);
  }
  return parts.join('/');
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/**
 * Broken relative links and anchors in every `tracks/<slug>/**.md` file. `allPaths` is
 * every file of the repo (the API reads only .md/.yaml into `files`); without it, links
 * to other kinds of files are not checked.
 */
export function findBrokenLinks(
  files: ReadonlyMap<string, string>,
  allPaths?: readonly string[],
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const anchorsOf = new Map<string, Set<string>>();
  const anchors = (path: string) => {
    let set = anchorsOf.get(path);
    if (!set) anchorsOf.set(path, (set = headingAnchors(files.get(path) ?? '')));
    return set;
  };
  const known = new Set([...files.keys(), ...(allPaths ?? [])]);
  const isFolder = (path: string) => {
    const prefix = `${path}/`;
    for (const key of known) if (key.startsWith(prefix)) return true;
    return false;
  };
  const checkable = (path: string) => allPaths !== undefined || /\.(md|ya?ml)$/.test(path);

  for (const [path, markdown] of files) {
    const track = /^tracks\/[^/]+\//.exec(path)?.[0];
    if (!track || !path.endsWith('.md')) continue;
    const dir = path.slice(0, path.lastIndexOf('/'));

    for (const { target, line } of markdownLinks(markdown)) {
      if (!target || target.startsWith('/') || HAS_SCHEME.test(target)) continue;
      const hashAt = target.indexOf('#');
      const beforeHash = hashAt === -1 ? target : target.slice(0, hashAt);
      const pathPart = decode(beforeHash.split('?')[0]);
      const anchor = hashAt === -1 ? '' : decode(target.slice(hashAt + 1));

      let file = path;
      if (pathPart) {
        const resolved = resolve(dir, pathPart.replace(/\/+$/, ''));
        if (resolved === null || !resolved.startsWith(track)) continue; // outside the track
        if (!known.has(resolved) && !isFolder(resolved)) {
          if (!checkable(resolved)) continue;
          issues.push({
            path,
            message: `line ${line}: link "${target}" points to ${resolved}, which does not exist in the track`,
          });
          continue;
        }
        file = resolved;
      }
      if (!anchor || !file.endsWith('.md') || !files.has(file)) continue;
      const ids = anchors(file);
      if (ids.has(anchor.normalize('NFC').toLowerCase())) continue;
      const hint = [...ids].slice(0, 8).join(', ');
      issues.push({
        path,
        message: `line ${line}: link "${target}": ${file === path ? 'this page' : file} has no heading with id "${anchor}"${hint ? ` (headings: ${hint})` : ''}`,
      });
    }
  }
  return issues;
}
