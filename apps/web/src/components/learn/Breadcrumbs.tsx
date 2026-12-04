import Link from 'next/link';
import { PromptGlyph } from '@/components/ui/PromptLabel';
import { crumbGlyph, promptLabelClass } from '@/components/ui/prompt-label';

export interface Crumb {
  label: string;
  /** Omit for the current page */
  href?: string;
}

/**
 * "Lộ trình › Track › Module" trail (INFORMATION-ARCHITECTURE §5).
 * `prompt` shows it as a shell path, "~/Lộ trình/Track $" (learning-hub#318), on the
 * lesson, exercise and track headers; the glyphs are aria-hidden, so a screen reader
 * still hears only the labels.
 */
export function Breadcrumbs({ items, prompt = false }: { items: Crumb[]; prompt?: boolean }) {
  const last = items.length - 1;
  return (
    <nav
      aria-label="Đường dẫn"
      className={prompt ? `muted ${promptLabelClass()}` : 'muted text-sm'}
    >
      <ol className={prompt ? 'flex flex-wrap items-center' : 'flex flex-wrap items-center gap-1'}>
        {items.map((item, i) => (
          <li
            key={`${i}-${item.label}`}
            className={prompt ? 'flex items-center' : 'flex items-center gap-1'}
          >
            {prompt ? <PromptGlyph symbol={crumbGlyph(i)} /> : i > 0 && <span aria-hidden>›</span>}
            {item.href ? (
              <Link href={item.href} className="hover:underline">
                {item.label}
              </Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
            {prompt && i === last && (
              <span className="ml-2">
                <PromptGlyph symbol="$" />
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
