import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import { toneSoftClass, type Tone } from '@/components/ui/tone';
import { bentoSpanClass } from './card-grid';

export interface CardItem {
  iconName: IconName;
  tone?: Tone;
  title: string;
  description: string;
  /** optional link shown at the bottom in brand colour */
  link?: { href: string; label: string };
}

/** Section title + flat surface cards with semantic line icons and optional bento layout. */
export function CardGrid({
  id,
  title,
  intro,
  items,
  stepNumbers = false,
  layout = 'grid',
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  items: CardItem[];
  /** Shows subtle 01, 02, 03 step indices in the top-right corner of each card. */
  stepNumbers?: boolean;
  /** `bento` balances 5 or 7 cards across a 6-column desktop grid so no row looks lopsided. */
  layout?: 'grid' | 'bento';
}) {
  const listClass =
    layout === 'bento'
      ? 'mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6'
      : 'mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section aria-labelledby={id} className="mt-14">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id={id} className="text-xl font-semibold sm:text-2xl">
          {title}
        </h2>
        {intro && <p className="muted mt-2 text-sm sm:text-base">{intro}</p>}
      </div>

      <ul className={listClass}>
        {items.map((item, index) => (
          <li
            key={item.title}
            className={`surface flex flex-col rounded-2xl p-5 shadow-sm ${
              item.link ? 'lift' : ''
            } ${layout === 'bento' ? bentoSpanClass(index, items.length) : ''}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                aria-hidden
                className={`inline-grid size-10 shrink-0 place-items-center rounded-lg border ${toneSoftClass(item.tone ?? 'brand')}`}
              >
                <Icon name={item.iconName} size="md" />
              </span>
              {stepNumbers && (
                <span aria-hidden className="muted font-mono text-xs font-semibold">
                  {String(index + 1).padStart(2, '0')}
                </span>
              )}
            </div>
            <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
            <p className="muted mt-1.5 flex-1 text-sm leading-relaxed">{item.description}</p>
            {item.link && <CardLink {...item.link} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CardLink({ href, label }: { href: string; label: string }) {
  const className =
    'mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline';
  // Internal pages use client-side navigation; other club sites carry the external icon (§7.7).
  return href.startsWith('/') ? (
    <Link href={href} className={className}>
      {label}
      <Icon name="next" size="sm" />
    </Link>
  ) : (
    <a href={href} rel="noopener noreferrer" className={className}>
      {label}
      <Icon name="external" size="sm" />
    </a>
  );
}
