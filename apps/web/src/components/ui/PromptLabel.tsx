import type { ReactNode } from 'react';
import { cx } from './cx';
import { promptLabelClass, type PromptSymbol } from './prompt-label';

/**
 * A prompt glyph ("$", "~/", "/"). aria-hidden so a screen reader does not read
 * "dollar" or "tilde" before every label (learning-hub#318); select-none keeps it
 * out of copied text.
 */
export function PromptGlyph({ symbol }: { symbol: PromptSymbol }) {
  return (
    <span aria-hidden="true" className="text-brand select-none">
      {symbol}
    </span>
  );
}

/**
 * A short terminal-style label: `$ 12/12 bài tập`. Only for short labels, never
 * for paragraphs (DESIGN-SYSTEM §3.1).
 */
export function PromptLabel({
  symbol = '$',
  className,
  children,
}: {
  symbol?: PromptSymbol;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span className={cx(promptLabelClass(), 'inline-flex items-baseline gap-1.5', className)}>
      <PromptGlyph symbol={symbol} />
      <span>{children}</span>
    </span>
  );
}
