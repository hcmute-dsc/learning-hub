import { splitInlineCode } from '@/components/exercise/inline-code';

/** A run of one-line content text: plain words, `code`, or a [link](href). */
export type InlineMarkdownPart =
  | { kind: 'text'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; text: string; href: string; external: boolean };

const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

/**
 * The only links a summary may carry (learning-hub#164): a path on this site ("/tracks/x",
 * but not "//host", which browsers read as another site) or an https:// address. Anything
 * else, such as `javascript:` or `http:`, is left as plain text.
 */
function safeHref(href: string): { href: string; external: boolean } | null {
  if (href.startsWith('/') && !href.startsWith('//')) return { href, external: false };
  if (/^https:\/\/[^\s/]+/i.test(href)) return { href, external: true };
  return null;
}

function pushText(parts: InlineMarkdownPart[], text: string) {
  if (text === '') return;
  for (const part of splitInlineCode(text)) {
    if (part.text === '') continue;
    // Unescape Markdown table pipe escapes (`\|` -> `|`) written in lesson summaries (e.g. SQL `\|\|`).
    const clean = part.code ? part.text : part.text.replace(/\\\|/g, '|');
    parts.push({ kind: part.code ? 'code' : 'text', text: clean });
  }
}

/**
 * Splits a track or chapter summary on the little Markdown it may use: `[text](href)` links
 * and `inline code`. Summaries are one or two sentences written in the content repos, so
 * this avoids loading the full Markdown renderer for them. A link with an unsafe href keeps
 * its text only.
 */
export function splitInlineMarkdown(text: string): InlineMarkdownPart[] {
  const parts: InlineMarkdownPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    pushText(parts, text.slice(last, match.index));
    const [, label, href] = match;
    const safe = safeHref(href);
    if (safe) parts.push({ kind: 'link', text: label, ...safe });
    else parts.push({ kind: 'text', text: label });
    last = match.index + match[0].length;
  }
  pushText(parts, text.slice(last));
  return parts;
}

/**
 * `splitInlineMarkdown` with every link reduced to its text, `code` kept. For a summary shown
 * inside another link, such as a lesson row of the track outline (learning-hub#171): an `<a>`
 * inside an `<a>` is invalid HTML and the click would be ambiguous.
 */
export function splitInlineMarkdownWithoutLinks(text: string): InlineMarkdownPart[] {
  const parts: InlineMarkdownPart[] = [];
  for (const part of splitInlineMarkdown(text)) {
    const kind = part.kind === 'link' ? 'text' : part.kind;
    const last = parts.at(-1);
    // Join the link text with the words around it, so the row reads as one run of text.
    if (kind === 'text' && last?.kind === 'text') last.text += part.text;
    else parts.push({ kind, text: part.text });
  }
  return parts;
}

/**
 * The same text without Markdown, for places that cannot hold links or code: the
 * `<meta name="description">` tag and the track cards, which are links themselves.
 */
export function plainInlineMarkdown(text: string): string {
  return splitInlineMarkdown(text)
    .map((part) => part.text)
    .join('');
}
