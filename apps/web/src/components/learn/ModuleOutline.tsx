import type { Difficulty, ExerciseType, TrackItemsProgress } from '@hub/shared';
import { ProgressBar } from '@/components/learn/ProgressBar';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { ItemRow } from '@/components/track/ItemRow';
import { exerciseTone, lessonTone } from '@/components/track/track-items';
import { Icon } from '@/components/ui/Icon';
import {
  DIFFICULTY_LABEL,
  EXERCISE_STATE_LABEL,
  EXERCISE_TYPE_LABEL,
  LESSON_PROGRESS_LABEL,
} from '@/lib/labels';
import { exerciseHref, lessonHref, moduleAnchor } from './links';
import { countDone } from './track-progress';

export interface ModuleOutlineData {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  lessons: {
    id: string;
    title: string;
    /** one-paragraph summary from the front matter (learning-hub#171), null when none */
    summary: string | null;
    estMinutes: number | null;
    sourcePath?: string;
  }[];
  exercises: {
    id: string;
    title: string;
    type: ExerciseType;
    difficulty: Difficulty;
    sourcePath?: string;
  }[];
}

/**
 * One module of a track as a card: number, title, its own progress, then its lessons
 * and exercises in reading order (INFORMATION-ARCHITECTURE §5). The card folds
 * (learning-hub#61): a native <details>, so it works without JavaScript and with the
 * keyboard; the header with the progress bar stays visible when folded.
 */
export function ModuleOutline({
  module,
  index,
  progress,
  enrolled,
  defaultOpen,
}: {
  module: ModuleOutlineData;
  index: number;
  progress: Pick<TrackItemsProgress, 'lessons' | 'exercises'>;
  /** Before enrolling every lesson is "not started"; showing that on each row is only noise. */
  enrolled: boolean;
  /** Open on first render; see openModuleIndex. */
  defaultOpen: boolean;
}) {
  const anchor = moduleAnchor(module.slug);
  const count = countDone([module], progress);
  const finished = enrolled && count.total > 0 && count.done === count.total;

  return (
    // The id is a stable anchor: lesson and exercise breadcrumbs link to /tracks/x#module-y.
    // scroll-mt keeps the module title below the sticky site header after the jump.
    <details
      id={anchor}
      open={defaultOpen}
      className="surface group/module scroll-mt-20 rounded-2xl p-4 sm:p-6"
    >
      <summary className="flex cursor-pointer list-none items-start gap-4 rounded-xl [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-mono font-bold ${
            finished ? 'bg-success-solid text-white' : 'bg-brand-soft text-brand'
          }`}
        >
          {finished ? '✓' : String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`${anchor}-title`} className="text-base leading-snug font-semibold sm:text-lg">
            <span className="sr-only">Chương {index + 1}: </span>
            {module.title}
            {finished && <span className="sr-only"> (đã hoàn thành)</span>}
          </h3>
          {module.summary ? (
            <p className="muted mt-1 text-sm">
              <InlineMarkdown text={module.summary} />
            </p>
          ) : (
            count.total > 0 && (
              <p className="muted mt-0.5 text-xs">
                {module.lessons.length} bài học · {module.exercises.length} bài tập
              </p>
            )
          )}
          {enrolled && count.total > 0 && (
            <div className="mt-3 flex items-center gap-3 text-sm">
              <div className="max-w-48 flex-1">
                <ProgressBar
                  percent={count.percent}
                  label={`Tiến độ chương ${module.title}`}
                  showValue={false}
                />
              </div>
              <span className="muted font-mono tabular-nums">
                {count.done}/{count.total}
              </span>
            </div>
          )}
        </div>
        <span
          aria-hidden
          className="muted mt-1 grid size-8 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] transition-transform duration-200 group-open/module:rotate-180"
        >
          <Icon name="expand" size="sm" />
        </span>
      </summary>

      {count.total > 0 && (
        <ul className="mt-4 space-y-2">
          {module.lessons.map((l) => {
            const status = progress.lessons[l.id] ?? 'not_started';
            return (
              <ItemRow
                key={l.id}
                kind="lesson"
                href={lessonHref(l.id)}
                title={l.title}
                summary={l.summary}
                tone={lessonTone(status)}
                statusText={enrolled ? LESSON_PROGRESS_LABEL[status].text : null}
                meta={l.estMinutes ? `${l.estMinutes} phút` : null}
              />
            );
          })}
          {module.exercises.map((x) => {
            const state = progress.exercises[x.id] ?? 'not_started';
            return (
              <ItemRow
                key={x.id}
                kind="exercise"
                href={exerciseHref(x.id)}
                title={x.title}
                tone={exerciseTone(state)}
                // A lock is real even before enrolling, so exercise states always show.
                statusText={
                  enrolled || state !== 'not_started' ? EXERCISE_STATE_LABEL[state].text : null
                }
                meta={DIFFICULTY_LABEL[x.difficulty]}
                chip={EXERCISE_TYPE_LABEL[x.type]}
              />
            );
          })}
        </ul>
      )}
    </details>
  );
}
