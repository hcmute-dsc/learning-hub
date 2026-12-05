import { InlineMarkdown } from '../markdown/InlineMarkdown';

/**
 * Quiz and self-check text with `inline code` and [links](https://…). It reuses the lesson
 * summary renderer (learning-hub#164) instead of a second parser, so both places apply the
 * same href rules: https or a site path, anything else stays plain text (learning-hub#71).
 */
export function InlineText({ text }: { text: string }) {
  return <InlineMarkdown text={text} />;
}
