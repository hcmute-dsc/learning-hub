import type { ReactNode } from 'react';
import { cx } from '@/components/ui/cx';
import { learnLayoutClasses, type LearnLayoutVariant } from './learn-layout';

/**
 * Shared learning layout for lesson and exercise pages (#254): track outline sidebar beside
 * the main column, so lessons and exercises share identical sidebar placement and left
 * alignment. `variant="workspace"` (exercises, #319) gives the main column the full width at
 * lg for its statement + work area split and shows the outline from xl.
 */
export function LearnLayout({
  sidebar,
  children,
  className,
  variant = 'reading',
}: {
  sidebar: ReactNode;
  children: ReactNode;
  className?: string;
  variant?: LearnLayoutVariant;
}) {
  const classes = learnLayoutClasses(variant);
  return (
    <div className={classes.root}>
      <aside className={classes.aside}>
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2 pb-6">
          {sidebar}
        </div>
      </aside>
      <article className={cx('min-w-0', className)}>{children}</article>
    </div>
  );
}
