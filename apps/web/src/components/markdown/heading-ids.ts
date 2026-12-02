/**
 * Markdown heading helpers for content pages (learning-hub#204, #208):
 * - `githubSlug` / `rehypeHeadingIds`: adds GitHub-compatible `id` attributes to headings
 *   after `rehype-sanitize` so in-page `#anchor` links scroll to the matching heading
 *   without sanitize's `user-content-` prefix.
 * - `rehypeStripLeadingTitle`: drops a leading `# Title` heading when it duplicates the
 *   page's own `<h1>` title.
 *
 * Pure functions: tested in heading-ids.test.ts.
 */

interface HastText {
  type: 'text';
  value: string;
}

interface HastElement {
  type: 'element';
  tagName: string;
  properties?: Record<string, unknown>;
  children: HastNode[];
}

type HastNode = HastText | HastElement | { type: string; children?: HastNode[] };

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

function textOf(node: HastNode): string {
  if (node.type === 'text' && 'value' in node) return node.value;
  if ('children' in node && node.children) return node.children.map(textOf).join('');
  return '';
}

function normalizeTitle(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * GitHub-compatible heading slug keeping Vietnamese letters and marks intact
 * (e.g. "Chạy song song (Gather)" → "chạy-song-song-gather").
 * The content validator checks `#anchor` links with a copy of this rule
 * (`githubSlug` in packages/content/src/links.ts, learning-hub#307): change both together.
 */
export function githubSlug(text: string): string {
  return text
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');
}

/**
 * rehype plugin: removes the first element when it is an `<h1>` whose plain text matches
 * `pageTitle` (learning-hub#208). Runs before `rehypeHeadingIds`.
 */
export function rehypeStripLeadingTitle(pageTitle?: string | null) {
  const expected = pageTitle ? normalizeTitle(pageTitle) : '';
  return (tree: HastNode) => {
    if (!expected || !('children' in tree) || !tree.children) return;
    const index = tree.children.findIndex(
      (child) => !(child.type === 'text' && 'value' in child && child.value.trim() === ''),
    );
    if (index === -1) return;
    const first = tree.children[index];
    if (first.type !== 'element' || (first as HastElement).tagName !== 'h1') return;
    if (normalizeTitle(textOf(first)) === expected) {
      tree.children.splice(index, 1);
    }
  };
}

/**
 * rehype plugin: sets GitHub-style `id` on every heading that lacks one, appending `-1`,
 * `-2`, ... when duplicate headings appear in the same document (learning-hub#204).
 */
export function rehypeHeadingIds() {
  return (tree: HastNode) => {
    const used = new Set<string>();
    const counts = new Map<string, number>();

    function visit(node: HastNode): void {
      if (!('children' in node) || !node.children) return;
      for (const child of node.children) {
        if (child.type === 'element') {
          const el = child as HastElement;
          if (HEADINGS.has(el.tagName)) {
            const existing = el.properties?.id;
            if (typeof existing === 'string' && existing) {
              used.add(existing);
            } else {
              const base = githubSlug(textOf(el));
              if (base) {
                let id = base;
                let n = counts.get(base) ?? 0;
                while (used.has(id)) {
                  n += 1;
                  id = `${base}-${n}`;
                }
                counts.set(base, n);
                used.add(id);
                el.properties = { ...el.properties, id };
              }
            }
          }
        }
        visit(child);
      }
    }

    visit(tree);
  };
}
