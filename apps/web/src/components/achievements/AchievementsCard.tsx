import Link from 'next/link';
import type { Achievements } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { BadgeList } from './BadgeList';
import { badgeCards, streakMessage } from './achievements';

/**
 * Dashboard card with the streak and every badge, earned or not (PRD F12). Not shown at
 * all when the member turned achievements off; the link to /settings says where.
 */
export function AchievementsCard({ achievements }: { achievements: Achievements }) {
  const { streak } = achievements;
  const cards = badgeCards(achievements.badges, true);
  const earned = cards.filter((card) => card.awardedAt !== null).length;
  return (
    <section aria-labelledby="achievements-heading" className="surface rounded-2xl p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="inline-grid size-10 shrink-0 place-items-center rounded-lg border border-warning-line bg-warning-soft text-warning"
          >
            <Icon name="certificate" size="md" />
          </span>
          <div>
            <h2 id="achievements-heading" className="text-base font-semibold">
              Thành tích
            </h2>
            <p className="muted font-mono text-xs tabular-nums">
              Huy hiệu {earned}/{cards.length}
            </p>
          </div>
        </div>
        <Link
          href="/settings"
          className="inline-flex min-h-11 shrink-0 items-center text-sm text-[var(--muted)] underline decoration-[var(--border)] underline-offset-4 transition-colors hover:text-brand hover:decoration-brand sm:min-h-7 sm:text-xs"
        >
          Ẩn trong Cài đặt
        </Link>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3">
        <span
          aria-hidden
          className="inline-grid size-10 shrink-0 place-items-center rounded-lg border border-brand-line bg-brand-soft text-brand"
        >
          <Icon name="streak" size="md" />
        </span>
        <div className="min-w-0">
          <p className="text-sm leading-snug font-semibold">
            <span className="font-mono text-2xl text-brand tabular-nums">{streak.current}</span>{' '}
            ngày học liên tiếp
          </p>
          <p className="muted text-xs">{streakMessage(streak)}</p>
        </div>
      </div>

      <div className="mt-4">
        <BadgeList cards={cards} />
      </div>
    </section>
  );
}
