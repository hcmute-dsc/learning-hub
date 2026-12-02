import type { ReactNode } from 'react';

/**
 * The top of every page except the home hero: one h1, a one-line description and the
 * page's actions on the right (below the title on a phone). No eyebrow label that
 * repeats the menu name, no emoji, no gradient banner (DESIGN-SYSTEM.md).
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** usually one ButtonLink/Button; the page's primary action if it has one */
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
        {description && <p className="muted mt-1 max-w-2xl text-sm">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
