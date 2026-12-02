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
  compactMobile = false,
  layout = 'grid',
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  items: CardItem[];
  /** Shows subtle 01, 02, 03 step indices in the top-right corner of each card. */
  stepNumbers?: boolean;
  /** On phones (< sm), collapse 3-step cards into a compact 3-column strip so the catalog starts sooner (#273). */
  compactMobile?: boolean;
  /** `bento` balances 5 or 7 cards across a 6-column desktop grid so no row looks lopsided. */
  layout?: 'grid' | 'bento';
}) {
  const listClass = compactMobile
    ? 'mt-4 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-4'
    : layout === 'bento'
      ? 'mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6'
      : 'mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section aria-labelledby={id} className={compactMobile ? 'mt-8 sm:mt-14' : 'mt-14'}>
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
            className={`surface flex flex-col rounded-2xl shadow-sm ${
              compactMobile
                ? 'items-center p-3 text-center sm:items-start sm:p-5 sm:text-left'
                : 'p-5'
            } ${item.link ? 'lift' : ''} ${layout === 'bento' ? bentoSpanClass(index, items.length) : ''}`}
          >
            <div className="flex w-full items-center justify-center gap-2 sm:justify-between">
              <span
                aria-hidden
                className={`inline-grid size-10 shrink-0 place-items-center rounded-lg border ${toneSoftClass(item.tone ?? 'brand')}`}
              >
                <Icon name={item.iconName} size="md" />
              </span>
              {stepNumbers && (
                <span
                  aria-hidden
                  className={`muted font-mono text-xs font-semibold ${compactMobile ? 'hidden sm:inline' : ''}`}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>
              )}
            </div>
            <h3
              className={
                compactMobile
                  ? 'mt-2.5 text-xs font-semibold sm:mt-4 sm:text-base'
                  : 'mt-4 text-base font-semibold'
              }
            >
              {item.title}
            </h3>
            <p
              className={`muted mt-1.5 flex-1 text-sm leading-relaxed ${
                compactMobile ? 'hidden sm:block' : ''
              }`}
            >
              {item.description}
            </p>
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
