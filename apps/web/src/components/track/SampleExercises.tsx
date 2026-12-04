import type { ExerciseType } from '@hub/shared';
import { moduleAnchor } from '@/components/learn/links';
import { Badge } from '@/components/ui/Badge';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import { DIFFICULTY_LABEL, EXERCISE_TYPE_LABEL } from '@/lib/labels';
import type { SampleExercise } from './sample-exercises';

const TYPE_ICON: Record<ExerciseType, IconName> = {
  code: 'exercise',
  quiz: 'quiz',
  project: 'project',
  self_check: 'exercise',
};

/**
 * "Bài tập mẫu" for signed-out visitors (learning-hub#326): what they will actually do in
 * this track. Exercises open only after sign-in, so each card links to its chapter in the
 * outline below instead; the single sign-in button stays in the header and at the bottom.
 */
export function SampleExercises({ exercises }: { exercises: SampleExercise[] }) {
  if (exercises.length === 0) return null;
  return (
    <section aria-labelledby="track-samples-title">
      <h2 id="track-samples-title" className="text-lg font-semibold sm:text-xl">
        Bài tập mẫu
      </h2>
      <p className="muted mt-1 text-sm">Vài bài bạn sẽ tự làm trong lộ trình này.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {exercises.map((x) => (
          <li key={x.id} className="surface flex flex-col gap-2 rounded-xl p-4">
            <p className="flex items-start gap-2 font-medium">
              <span className="mt-0.5 text-brand">
                <Icon name={TYPE_ICON[x.type]} size="sm" />
              </span>
              {x.title}
            </p>
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Badge>{EXERCISE_TYPE_LABEL[x.type]}</Badge>
              <span className="muted">Độ khó: {DIFFICULTY_LABEL[x.difficulty]}</span>
            </p>
            <a
              href={`#${moduleAnchor(x.moduleSlug)}`}
              className="mt-auto text-sm text-brand underline-offset-2 hover:underline"
            >
              Chương {x.moduleIndex + 1}: {x.moduleTitle}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
