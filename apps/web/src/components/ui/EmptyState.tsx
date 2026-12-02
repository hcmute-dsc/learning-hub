import type { ReactNode } from 'react';
import { Icon } from './Icon';
import type { IconName } from './icon-meanings';

/**
 * What a list shows when it has nothing: a line icon, one sentence that says WHY it is
 * empty, and the next step (usually a ButtonLink). No emoji, no cheering
 * ("Dự án đầu tiên có thể là của bạn!"), FRONTEND-DESIGN §8.
 */
export function EmptyState({
  icon = 'empty',
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="surface flex flex-col items-center rounded-2xl px-4 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-neutral-soft text-neutral">
        <Icon name={icon} size="lg" />
      </span>
      <h2 className="mt-3 font-semibold">{title}</h2>
      {description && <p className="muted mt-1 max-w-md text-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </section>
  );
}
