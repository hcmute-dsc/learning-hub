import Link from 'next/link';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import type { QuickLink } from './dashboard';

export type { QuickLink };

export interface StartAction {
  iconName: IconName;
  title: string;
  description: string;
  href: string;
  cta: string;
  /** Optional track progress percent shown inside the primary continue block (#245). */
  percent?: number;
}

/**
 * Dashboard action hierarchy (DESIGN-SYSTEM.md §1.1, #245, #259): one prominent primary block
 * ("Tiếp tục học" or "Bắt đầu với một lộ trình"), optional setup reminders, and
 * secondary destinations in a compact link row instead of equal-weight cards.
 */
export function StartCards({
  heading = 'Bắt đầu từ đâu',
  primary,
  reminders = [],
  quickLinks = [],
}: {
  heading?: string;
  primary: StartAction;
  reminders?: StartAction[];
  quickLinks?: QuickLink[];
}) {
  return (
    <section aria-labelledby="start-here" className="space-y-4">
      <h2 id="start-here" className="text-xl font-semibold">
        {heading}
      </h2>

      <div className="surface rounded-2xl border-brand-line p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <span
              aria-hidden
              className="inline-grid size-10 shrink-0 place-items-center rounded-lg border border-brand-line bg-brand-soft text-brand"
            >
              <Icon name={primary.iconName} size="md" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold sm:text-lg">{primary.title}</h3>
              <p className="muted mt-1 text-sm leading-relaxed">{primary.description}</p>
            </div>
          </div>
          <ButtonLink href={primary.href} variant="primary" className="shrink-0">
            {primary.cta}
            <Icon name="next" size="sm" />
          </ButtonLink>
        </div>
        {primary.percent !== undefined && (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <ProgressBar
              percent={primary.percent}
              label={`Tiến độ ${primary.title}`}
              showValue={false}
            />
          </div>
        )}
      </div>

      {reminders.length > 0 && (
        <ul aria-label="Chuẩn bị máy" className="space-y-3">
          {reminders.map((item) => (
            <li
              key={item.href}
              className="flex flex-col gap-3 rounded-2xl border border-warning-line bg-warning-soft p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Icon name={item.iconName} size="md" className="mt-0.5 text-warning" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="muted mt-0.5 text-sm">{item.description}</p>
                </div>
              </div>
              <ButtonLink href={item.href} variant="secondary" size="sm" className="shrink-0">
                {item.cta}
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}

      {quickLinks.length > 0 && (
        <nav aria-label="Lối tắt khác">
          <ul className="flex flex-wrap gap-2">
            {quickLinks.map((item) => {
              const cls =
                'surface press inline-flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:border-brand-500 hover:text-brand sm:min-h-9';
              return (
                <li key={item.href}>
                  {item.external ? (
                    <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls}>
                      <Icon name={item.iconName} size="sm" className="text-neutral" />
                      <span>{item.label}</span>
                      <Icon name="external" size="sm" className="text-neutral" />
                      <span className="sr-only"> (mở ở tab mới)</span>
                    </a>
                  ) : (
                    <Link href={item.href} className={cls}>
                      <Icon name={item.iconName} size="sm" className="text-neutral" />
                      <span>{item.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </section>
  );
}
