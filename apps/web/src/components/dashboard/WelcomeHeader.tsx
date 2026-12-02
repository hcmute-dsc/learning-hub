import { Icon } from '@/components/ui/Icon';
import { CLUB_SHORT_NAME } from '@/lib/club';

export interface DashboardQuickStats {
  tracks: number;
  doneItems: number;
  streak: number | null;
}

/**
 * Navy welcome band at the top of the dashboard (`.hero-code-bg` in globals.css).
 * Shows the greeting and live summary counters; the main action lives once in StartCards
 * below so nothing is repeated (DESIGN-SYSTEM.md §1.1).
 */
export function WelcomeHeader({
  name,
  message,
  stats,
}: {
  name: string;
  message: string;
  stats?: DashboardQuickStats;
}) {
  return (
    <header className="hero-code-bg overflow-hidden rounded-2xl border border-white/10 p-5 text-white shadow-sm sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 sm:items-center">
          {/* The club logo, not a "DSC" text badge: in text the club is always "HCMUTE DSC" (#110).
              The band is always navy, so it always uses the light-on-dark version. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset, no resizing needed */}
          <img
            src="/brand/hcmute-dsc-mark-dark.png"
            alt={CLUB_SHORT_NAME}
            height={36}
            style={{ height: 36, width: 'auto' }}
            className="mt-1 shrink-0 sm:mt-0"
          />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Xin chào, {name}</h1>
            <p className="mt-1 text-sm text-slate-200/85 sm:text-base">{message}</p>
          </div>
        </div>

        {stats && (
          <dl className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-white/15 bg-white/[0.06] px-4 py-2.5">
            <div>
              <dt className="text-xs text-slate-300/85">Lộ trình</dt>
              <dd className="font-mono text-lg font-bold tabular-nums">{stats.tracks}</dd>
            </div>
            <div className="h-7 w-px bg-white/15" aria-hidden />
            <div>
              <dt className="text-xs text-slate-300/85">Bài đã xong</dt>
              <dd className="font-mono text-lg font-bold tabular-nums">{stats.doneItems}</dd>
            </div>
            {stats.streak !== null && (
              <>
                <div className="h-7 w-px bg-white/15" aria-hidden />
                <div>
                  <dt className="text-xs text-slate-300/85">Chuỗi ngày</dt>
                  <dd className="flex items-center gap-1 font-mono text-lg font-bold text-[#f39a77] tabular-nums">
                    <Icon name="streak" size="sm" />
                    {stats.streak}
                  </dd>
                </div>
              </>
            )}
          </dl>
        )}
      </div>
    </header>
  );
}
