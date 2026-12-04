import Link from 'next/link';
import type { CompletedReview, Difficulty, ExerciseType, ExerciseView } from '@hub/shared';
import { ReportContentButton } from '@/components/content-report/ReportContentButton';
import { Breadcrumbs } from '@/components/learn/Breadcrumbs';
import { lessonHref, moduleHref } from '@/components/learn/links';
import { Badge } from '@/components/ui/Badge';
import { HexIcon } from '@/components/ui/HexIcon';
import type { IconName } from '@/components/ui/icon-meanings';
import type { Tone } from '@/components/ui/tone';
import { DIFFICULTY_LABEL, EXERCISE_TYPE_LABEL } from '@/lib/labels';
import type { TrackVisual } from '@/lib/track-icon';
import { ExerciseStateBadge } from './ExerciseStateBadge';
import { ExerciseStatusBanner } from './ExerciseStatusBanner';

const TYPE_ICON: Record<ExerciseType, IconName> = {
  code: 'code',
  quiz: 'quiz',
  project: 'project',
  self_check: 'check',
};

/** Easy uses info (sky) so it never collides with green "Hoàn thành" (#254). */
const DIFFICULTY_TONE: Record<Difficulty, Tone> = {
  easy: 'info',
  medium: 'warning',
  hard: 'danger',
};

/**
 * Breadcrumb, title, info chips and the status banner of an exercise
 * (INFORMATION-ARCHITECTURE §6 header, #254).
 */
export function ExerciseHeader({
  exercise,
  trackIcon,
  review = null,
}: {
  exercise: ExerciseView;
  /** The track hexagon, the same as on the track page (lib/track-icon.ts, #317) */
  trackIcon: TrackVisual;
  /** The mentor review the banner mentions (bannerReview in exercise-status.ts) */
  review?: { submissionId: string; review: CompletedReview } | null;
}) {
  return (
    <header className="space-y-5">
      <Breadcrumbs
        prompt
        items={[
          { label: 'Lộ trình', href: '/tracks' },
          { label: exercise.track.title, href: `/tracks/${exercise.track.slug}` },
          {
            label: exercise.module.title,
            href: moduleHref(exercise.track.slug, exercise.module.slug),
          },
        ]}
      />

      <div className="flex items-start gap-4">
        <span className="hidden sm:block">
          <HexIcon
            label={trackIcon.label}
            levelMark={trackIcon.levelMark}
            tone={trackIcon.tone}
            size={60}
          />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight font-bold sm:text-3xl">{exercise.title}</h1>
          <ul aria-label="Thông tin bài tập" className="mt-3 flex flex-wrap items-center gap-2">
            <li>
              <ExerciseStateBadge state={exercise.state} />
            </li>
            <li>
              <Badge tone="neutral" icon={TYPE_ICON[exercise.type]}>
                {EXERCISE_TYPE_LABEL[exercise.type]}
              </Badge>
            </li>
            <li>
              <Badge tone={DIFFICULTY_TONE[exercise.difficulty]}>
                Độ khó: {DIFFICULTY_LABEL[exercise.difficulty]}
              </Badge>
            </li>
            {exercise.requiresReview && (
              <li>
                <Badge tone="neutral" icon="inReview">
                  Có mentor review
                </Badge>
              </li>
            )}
            {exercise.attempts > 0 && (
              <li>
                <Badge tone="neutral">{exercise.attempts} lần nộp</Badge>
              </li>
            )}
          </ul>
          {exercise.lesson && (
            <p className="muted mt-3 text-sm">
              Thuộc bài học:{' '}
              <Link
                href={lessonHref(exercise.lesson.id)}
                className="font-medium underline underline-offset-2 hover:text-brand"
              >
                {exercise.lesson.title}
              </Link>
            </p>
          )}
          <div className="muted mt-2 text-sm">
            <ReportContentButton
              target={{ kind: 'exercise', id: exercise.id }}
              title={exercise.title}
              trackTitle={exercise.track.title}
            />
          </div>
        </div>
      </div>

      <ExerciseStatusBanner state={exercise.state} lockedBy={exercise.lockedBy} review={review} />
    </header>
  );
}
