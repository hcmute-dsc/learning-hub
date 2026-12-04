import type { ReactNode } from 'react';
import type { TrackLevel } from '@hub/shared';
import { Breadcrumbs } from '@/components/learn/Breadcrumbs';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { Badge } from '@/components/ui/Badge';
import { HexIcon } from '@/components/ui/HexIcon';
import { PromptLabel } from '@/components/ui/PromptLabel';
import type { Tone } from '@/components/ui/tone';
import { LEVEL_LABEL } from '@/lib/labels';
import { trackVisual } from '@/lib/track-icon';

const LEVEL_TONE: Record<TrackLevel, Tone> = {
  beginner: 'neutral',
  intermediate: 'info',
  advanced: 'warning',
};

/**
 * Top band of the track page: hexagon badge, title, summary, facts as Badges and
 * the main call to action (passed in as `action`, so this component stays a pure layout).
 */
export function TrackHeader({
  title,
  summary,
  tags,
  level,
  estHours,
  lessonCount,
  exerciseCount,
  beforeAction,
  action,
}: {
  title: string;
  summary: string | null;
  tags: string[];
  level: TrackLevel | null;
  estHours: number | null;
  lessonCount: number;
  exerciseCount: number;
  beforeAction?: ReactNode;
  action: ReactNode;
}) {
  const visual = trackVisual({ title, tags, level });

  return (
    <header>
      <Breadcrumbs prompt items={[{ label: 'Lộ trình', href: '/tracks' }, { label: title }]} />

      <div className="surface mt-3 rounded-2xl p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
          <HexIcon label={visual.label} levelMark={visual.levelMark} tone={visual.tone} size={80} />

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
            {summary && (
              <p className="muted mt-2 max-w-2xl text-sm leading-relaxed sm:text-base">
                <InlineMarkdown text={summary} />
              </p>
            )}

            <ul aria-label="Thông tin lộ trình" className="mt-4 flex flex-wrap gap-2">
              {level && (
                <li>
                  <Badge tone={LEVEL_TONE[level]} icon="level">
                    {LEVEL_LABEL[level]}
                  </Badge>
                </li>
              )}
              {estHours !== null && estHours > 0 && (
                <li>
                  <Badge tone="neutral" icon="duration">
                    Khoảng {estHours} giờ
                  </Badge>
                </li>
              )}
              {/* Counts as a terminal line, like the breadcrumb above (learning-hub#318). */}
              <li className="flex items-center">
                <PromptLabel className="muted">
                  {lessonCount} bài học, {exerciseCount} bài tập
                </PromptLabel>
              </li>
            </ul>

            {beforeAction && <div className="mt-4">{beforeAction}</div>}
            <div className="mt-5">{action}</div>
          </div>
        </div>
      </div>
    </header>
  );
}
