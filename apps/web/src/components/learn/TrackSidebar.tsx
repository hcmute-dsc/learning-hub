import Link from 'next/link';
import type { ExerciseState, TrackItemsProgress } from '@hub/shared';
import { HexIcon } from '@/components/ui/HexIcon';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import { EXERCISE_STATE_LABEL, LESSON_PROGRESS_LABEL } from '@/lib/labels';
import type { TrackDetail } from '@/lib/track';
import { trackVisual } from '@/lib/track-icon';
import { exerciseHref, lessonHref } from './links';
import { ProgressBar } from './ProgressBar';
import { countDone } from './track-progress';

const EXERCISE_STATE_ICON: Partial<Record<ExerciseState, IconName>> = {
  locked: 'locked',
  testing: 'pending',
  in_review: 'inReview',
  needs_changes: 'edit',
  completed: 'done',
};

/**
 * "Where am I in this track": every module with its lessons and exercises, the current
 * item highlighted and the current module open. Shown beside a lesson on wide screens
 * and in a collapsible box on phones (lessons/[id]/page.tsx).
 */
export function TrackSidebar({
  track,
  progress,
  currentId,
}: {
  track: TrackDetail;
  progress: TrackItemsProgress;
  currentId: string;
}) {
  const overall = countDone(track.modules, progress);
  const visual = trackVisual(track);

  return (
    <nav aria-label={`Mục lục: ${track.title}`} className="text-sm">
      <Link href={`/tracks/${track.slug}`} className="flex items-center gap-3 hover:underline">
        <HexIcon label={visual.label} levelMark={visual.levelMark} tone={visual.tone} size={40} />
        <span className="font-semibold leading-tight">{track.title}</span>
      </Link>
      <div className="mt-3">
        <ProgressBar percent={overall.percent} label={`Tiến độ ${track.title}`} />
        <p className="muted mt-1 text-xs">
          {overall.done}/{overall.total} bài đã xong
        </p>
      </div>

      <ol className="mt-4 space-y-1">
        {track.modules.map((m) => {
          const isCurrent =
            m.lessons.some((l) => l.id === currentId) ||
            m.exercises.some((x) => x.id === currentId);
          const mod = countDone([m], progress);
          return (
            <li key={m.id}>
              <details open={isCurrent}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-md px-2 py-1.5 font-medium hover:bg-[var(--code-bg)]">
                  <span className="min-w-0">{m.title}</span>
                  <span className="muted shrink-0 font-mono text-xs tabular-nums">
                    {mod.done}/{mod.total}
                  </span>
                </summary>
                <ul className="mb-2 ml-2 border-l border-[var(--border)] pl-2">
                  {m.lessons.map((l) => {
                    const st = progress.lessons[l.id] ?? 'not_started';
                    return (
                      <SidebarItem
                        key={l.id}
                        href={lessonHref(l.id)}
                        title={l.title}
                        status={LESSON_PROGRESS_LABEL[st]}
                        icon={st === 'completed' ? 'done' : undefined}
                        done={st === 'completed'}
                        current={l.id === currentId}
                      />
                    );
                  })}
                  {m.exercises.map((x) => {
                    const st = progress.exercises[x.id] ?? 'not_started';
                    return (
                      <SidebarItem
                        key={x.id}
                        href={exerciseHref(x.id)}
                        title={x.title}
                        status={EXERCISE_STATE_LABEL[st]}
                        icon={EXERCISE_STATE_ICON[st]}
                        done={st === 'completed'}
                        current={x.id === currentId}
                        exercise
                      />
                    );
                  })}
                </ul>
              </details>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function SidebarItem({
  href,
  title,
  status,
  icon,
  done,
  current,
  exercise = false,
}: {
  href: string;
  title: string;
  status: { text: string; icon: string };
  icon?: IconName;
  done: boolean;
  current: boolean;
  exercise?: boolean;
}) {
  return (
    <li>
      <Link
        prefetch={false}
        href={href}
        aria-current={current ? 'page' : undefined}
        className={`flex items-start gap-2 rounded-md px-2 py-1 leading-snug ${
          current ? 'bg-brand-soft font-semibold text-brand' : 'hover:bg-[var(--code-bg)]'
        }`}
      >
        <span
          aria-hidden
          className={`mt-0.5 flex w-4 shrink-0 items-center justify-center ${done ? 'text-success' : 'muted'}`}
        >
          {icon ? <Icon name={icon} size="sm" /> : status.icon}
        </span>
        <span className="min-w-0">
          {exercise && <span className="sr-only">Bài tập: </span>}
          {title}
          <span className="sr-only"> ({status.text})</span>
        </span>
      </Link>
    </li>
  );
}
