import type { ReactNode } from 'react';
import { cx } from '@/components/ui/cx';

/**
 * Shared two-column learning layout for lesson and exercise pages (#254):
 * track outline sidebar from lg (1024px) beside one centered reading column (max 60rem),
 * so lessons and exercises share identical sidebar placement and left alignment.
 */
export function LearnLayout({
  sidebar,
  children,
  className,
}: {
  sidebar: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="page-wide lg:grid lg:grid-cols-[17rem_minmax(0,60rem)] lg:justify-center lg:gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2 pb-6">
          {sidebar}
        </div>
      </aside>
      <article className={cx('min-w-0', className)}>{children}</article>
    </div>
  );
}
