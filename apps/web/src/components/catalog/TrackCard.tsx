import Link from 'next/link';
import type { TrackLevel, TrackSummary } from '@hub/shared';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { plainInlineMarkdown } from '@/components/markdown/inline-markdown';
import { Badge } from '@/components/ui/Badge';
import { HexIcon } from '@/components/ui/HexIcon';
import type { Tone } from '@/components/ui/tone';
import { LEVEL_LABEL } from '@/lib/labels';
import { trackVisual } from '@/lib/track-icon';
import { tagLabel, visibleTrackTags, type CatalogFilters } from './catalog';

/** DESIGN-SYSTEM §2.1: levels never use `brand` (reserved for primary action / selected). */
const LEVEL_TONE: Record<TrackLevel, Tone> = {
  beginner: 'neutral',
  intermediate: 'info',
  advanced: 'warning',
};

/**
 * One track in the catalog grid, like Exercism's /tracks cards.
 * The whole card opens the track (`after:inset-0`); tags are non-interactive Badges so
 * phone taps never accidentally trigger a filter instead of opening the track (#279).
 */
export function TrackCard({
  track,
  filters,
  percent,
  starter = false,
}: {
  track: TrackSummary;
  filters: CatalogFilters;
  percent?: number;
  starter?: boolean;
}) {
  const visual = trackVisual(track);
  const { visible, hiddenCount } = visibleTrackTags(track.tags, filters.tags);

  return (
    <article className="surface lift group/card relative flex h-full flex-col rounded-2xl p-5 shadow-sm">
      <span className="flex items-start gap-3.5">
        <HexIcon label={visual.label} levelMark={visual.levelMark} tone={visual.tone} size={56} />
        <span className="min-w-0">
          <Link
            href={`/tracks/${track.slug}`}
            className="block text-base leading-snug font-semibold group-hover/card:underline after:absolute after:inset-0 after:z-[1] after:rounded-2xl sm:text-lg"
          >
            {track.title}
          </Link>
          <span className="muted mt-1 block font-mono text-xs tabular-nums">
            {track.lessonCount} bài học · {track.exerciseCount} bài tập
            {track.estHours ? ` · ~${track.estHours} giờ` : ''}
          </span>
        </span>
      </span>

      {/* The whole card is a link, so the summary loses its links here (learning-hub#164). */}
      {track.summary && (
        <span className="muted mt-3 line-clamp-2 text-sm leading-relaxed">
          {plainInlineMarkdown(track.summary)}
        </span>
      )}

      <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
        <Badge tone={LEVEL_TONE[track.level]}>{LEVEL_LABEL[track.level]}</Badge>
        {starter && <Badge tone="success">Không cần biết trước</Badge>}
        {visible.map((tag) => {
          const selected = filters.tags.includes(tag);
          return (
            <Badge key={tag} tone={selected ? 'brand' : 'neutral'}>
              {tagLabel(tag)}
            </Badge>
          );
        })}
        {hiddenCount > 0 && <Badge tone="neutral">+{hiddenCount}</Badge>}
      </span>

      {percent !== undefined && <EnrolledProgress title={track.title} percent={percent} />}
    </article>
  );
}

function EnrolledProgress({ title, percent }: { title: string; percent: number }) {
  const done = percent >= 100;
  return (
    <span className="mt-4 block border-t border-[var(--border)] pt-3">
      <span className={`text-xs font-medium ${done ? 'text-success' : 'text-brand'}`}>
        {done ? '✓ Đã hoàn thành' : `Đang học ${Math.round(percent)}%`}
      </span>
      <span className="mt-1 block">
        <ProgressBar percent={percent} label={`Tiến độ lộ trình ${title}`} showValue={false} />
      </span>
    </span>
  );
}
