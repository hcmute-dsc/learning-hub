import Link from 'next/link';
import { splitInlineMarkdown, splitInlineMarkdownWithoutLinks } from './inline-markdown';

/**
 * A track, chapter or lesson summary with its [links](/tracks/x) and `code` (learning-hub#164).
 * `links={false}` shows link text only, for a summary that sits inside a link itself.
 */
export function InlineMarkdown({ text, links = true }: { text: string; links?: boolean }) {
  const parts = links ? splitInlineMarkdown(text) : splitInlineMarkdownWithoutLinks(text);
  return parts.map((part, index) => {
    if (part.kind === 'code') {
      return (
        <code key={index} className="inline-code">
          {part.text}
        </code>
      );
    }
    if (part.kind === 'link') {
      return part.external ? (
        <a
          key={index}
          href={part.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-brand-600"
        >
          {part.text}
        </a>
      ) : (
        <Link
          key={index}
          href={part.href}
          className="underline underline-offset-2 hover:text-brand-600"
        >
          {part.text}
        </Link>
      );
    }
    return <span key={index}>{part.text}</span>;
  });
}
