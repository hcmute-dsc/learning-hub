import { ProgressBar } from '@/components/learn/ProgressBar';
import { ProgressDots, ProgressLegend } from './ProgressDots';
import { countTones, type ModuleTrackGroup, type TrackItem } from './track-items';

/**
 * "Bạn đã hoàn thành X% lộ trình" with the dot grid (Exercism style). Before enrolling
 * the same grid is shown as a preview of what is ahead, so the page does not feel empty
 * and the member sees the size of the track before committing.
 * When `moduleGroups` has multiple chapters, dots are grouped by chapter for scannability.
 */
export function ProgressPanel({
  items,
  moduleGroups,
  percent,
  enrolled,
}: {
  items: TrackItem[];
  moduleGroups?: ModuleTrackGroup[];
  percent: number;
  enrolled: boolean;
}) {
  if (items.length === 0) return null;

  const groups = moduleGroups && moduleGroups.length > 1 ? moduleGroups : null;

  return (
    <section
      aria-labelledby="track-progress-title"
      className="surface rounded-2xl p-5 shadow-sm sm:p-6"
    >
      {enrolled ? (
        <>
          <h2 id="track-progress-title" className="text-lg font-semibold sm:text-xl">
            Bạn đã hoàn thành{' '}
            <span
              className={`font-mono tabular-nums ${percent >= 100 ? 'text-success' : 'text-brand'}`}
            >
              {percent}%
            </span>{' '}
            lộ trình
          </h2>
          <div className="mt-3">
            <ProgressBar percent={percent} label="Tiến độ lộ trình" showValue={false} />
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="track-progress-title" className="text-lg font-semibold sm:text-xl">
            {groups
              ? `${items.length} bài học và bài tập chia thành ${groups.length} chương`
              : `${items.length} bài học và bài tập`}
          </h2>
          <p className="muted text-sm">Ghi danh để theo dõi tiến độ từng bài.</p>
        </div>
      )}

      <div className="mt-4">
        {groups ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {groups.map((group, idx) => (
              <div
                key={group.id}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-3"
              >
                <div className="mb-2 flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-[var(--text)]" title={group.title}>
                    <span className="muted mr-1 font-mono">{String(idx + 1).padStart(2, '0')}</span>
                    {group.title}
                  </span>
                  <span className="muted shrink-0 font-mono tabular-nums">
                    {group.done}/{group.total}
                  </span>
                </div>
                <ProgressDots items={group.items} compact />
              </div>
            ))}
          </div>
        ) : (
          <ProgressDots items={items} />
        )}
        <ProgressLegend counts={countTones(items)} />
      </div>
    </section>
  );
}
