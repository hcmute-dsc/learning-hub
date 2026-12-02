import Link from 'next/link';
import type { TrackProgress } from '@hub/shared';
import { countItems } from '@/components/dashboard/dashboard';
import { HexIcon } from '@/components/ui/HexIcon';
import { trackVisual } from '@/lib/track-icon';
import { ProgressBar } from './ProgressBar';

/**
 * One enrolled track in the dashboard's "Lộ trình của bạn" list (USER-FLOWS §2).
 * The whole row links to the track page; the "continue" link lives in the start cards.
 */
export function EnrollmentCard({ track }: { track: TrackProgress }) {
  const { done, total } = countItems(track);
  const completed = track.status === 'completed';
  const visual = trackVisual({ title: track.title });
  return (
    <Link
      href={`/tracks/${track.slug}`}
      className="group/card flex items-center gap-3 p-4 transition-colors hover:bg-[var(--code-bg)]"
    >
      {/* TrackProgress has no tags, so the label and tone come from the title. */}
      <HexIcon label={visual.label} tone={visual.tone} size={48} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold group-hover/card:underline">
          {track.title}
        </span>
        <span className="mt-1.5 block">
          <ProgressBar percent={track.percent} label={`Tiến độ lộ trình ${track.title}`} />
        </span>
        <span className="muted mt-1 block text-xs">
          {completed ? '✓ Đã hoàn thành · ' : ''}
          {done}/{total} bài đã xong
          {track.cohort && ` · Đợt ${track.cohort}`}
        </span>
      </span>
      <span
        aria-hidden
        className="muted text-xl transition-transform group-hover/card:translate-x-1 group-hover/card:text-brand-600"
      >
        ›
      </span>
    </Link>
  );
}
