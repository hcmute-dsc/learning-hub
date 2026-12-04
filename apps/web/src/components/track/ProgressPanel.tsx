import type { NextItem } from '@hub/shared';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { buildCommitGraph, buildFinishNode } from './commit-graph';
import { CommitGraph } from './CommitGraph';
import { ProgressLegend } from './ProgressLegend';
import { countTones, type ModuleTrackGroup, type TrackItem } from './track-items';

/**
 * "Bạn đã hoàn thành X% lộ trình" with the progress drawn like `git log --graph`
 * (learning-hub#316): the order of chapters and items, and where the member stands.
 * Before enrolling the same graph is a preview of what is ahead, so the page does not
 * feel empty and the member sees the size of the track before committing.
 */
export function ProgressPanel({
  items,
  moduleGroups,
  percent,
  enrolled,
  next,
  certificateCode,
}: {
  items: TrackItem[];
  moduleGroups: ModuleTrackGroup[];
  percent: number;
  enrolled: boolean;
  /** The API's "Tiếp tục" item, marked "Bạn đang ở đây" once enrolled. */
  next: NextItem | null;
  /** The member's valid certificate for this track, if any: the finish node links to it. */
  certificateCode: string | null;
}) {
  if (items.length === 0) return null;

  const chapterCount = moduleGroups.length;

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
            {chapterCount > 1
              ? `${items.length} bài học và bài tập chia thành ${chapterCount} chương`
              : `${items.length} bài học và bài tập`}
          </h2>
          <p className="muted text-sm">Ghi danh để theo dõi tiến độ từng bài.</p>
        </div>
      )}

      <div className="mt-4">
        <CommitGraph
          chapters={buildCommitGraph(moduleGroups, enrolled ? next : null)}
          finish={buildFinishNode(items, enrolled, certificateCode)}
        />
        <ProgressLegend counts={countTones(items)} />
      </div>
    </section>
  );
}
