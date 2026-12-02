import Link from 'next/link';
import type { TrackLevel, TrackSummary } from '@hub/shared';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { HexIcon } from '@/components/ui/HexIcon';
import type { Tone } from '@/components/ui/tone';
import { plainInlineMarkdown } from '@/components/markdown/inline-markdown';
import { LEVEL_LABEL } from '@/lib/labels';
import { trackVisual } from '@/lib/track-icon';
import { toggleTagHref, visibleTrackTags, type CatalogFilters } from './catalog';

/** DESIGN-SYSTEM §2.1: levels never use `brand` (reserved for primary action / selected). */
const LEVEL_TONE: Record<TrackLevel, Tone> = {
  beginner: 'neutral',
  intermediate: 'info',
  advanced: 'warning',
};

/**
 * One track in the catalog grid, like Exercism's /tracks cards.
 * `percent` is set only when the member is enrolled in this track.
 *
 * Links cannot nest, so the title link is stretched over the whole card (`after:inset-0`,
 * `after:z-[1]` so children such as the progress bar stay under it) and the tag links sit
 * above it (`relative z-10`): a click on a tag filters the catalog, a click anywhere else
 * opens the track.
 */
export function TrackCard({
  track,
  filters,
  percent,
}: {
  track: TrackSummary;
  filters: CatalogFilters;
  percent?: number;
}) {
  const visual = trackVisual(track);
  const { visible, hiddenCount } = visibleTrackTags(track.tags, filters.tags);

  return (
    <article className="surface lift group/card relative flex h-full flex-col rounded-2xl p-5 shadow-sm">
      <span className="flex items-start gap-3.5">
        <HexIcon label={visual.label} tone={visual.tone} size={56} />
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
        {visible.map((tag) => {
          const selected = filters.tags.includes(tag);
          return (
            <Link
              key={tag}
              href={toggleTagHref(filters, tag)}
              aria-label={selected ? `Bỏ lọc theo chủ đề ${tag}` : `Lọc theo chủ đề ${tag}`}
              className={`relative z-10 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                selected
                  ? 'border-brand-solid bg-brand-solid text-white'
                  : 'border-neutral-line bg-neutral-soft text-neutral hover:border-brand-500 hover:text-brand'
              }`}
            >
              {tag}
            </Link>
          );
        })}
        {hiddenCount > 0 && (
          <span className="rounded-full border border-neutral-line bg-neutral-soft px-2 py-0.5 font-mono text-xs text-neutral">
            +{hiddenCount}
          </span>
        )}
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
