/**
 * Terminal-style short labels (learning-hub#318): the hero's "$ git clone" look
 * carried into inner pages, for breadcrumbs, status lines and counts only.
 * Body text stays in the sans font, so lessons are easy to read.
 */

/** The prompt glyphs. They are decoration, so the UI always hides them from screen readers. */
export const PROMPT_SYMBOLS = ['$', '~/', '/', '>'] as const;
export type PromptSymbol = (typeof PROMPT_SYMBOLS)[number];

/** Mono text of a short label; wraps long Vietnamese titles instead of overflowing at 375px. */
export function promptLabelClass(): string {
  return 'font-mono text-sm break-words';
}

/** Glyph in front of crumb `index`: "~/" at the root, "/" between the others. */
export function crumbGlyph(index: number): PromptSymbol {
  return index === 0 ? '~/' : '/';
}

/**
 * What a sighted reader sees for a trail, e.g. "~/Lộ trình/SQL $". Screen readers
 * get only the labels (the glyphs are aria-hidden), so this is for tests and docs.
 */
export function promptLine(labels: string[], symbol: PromptSymbol = '$'): string {
  const path = labels.map((label, i) => `${crumbGlyph(i)}${label}`).join('');
  return `${path} ${symbol}`;
}
