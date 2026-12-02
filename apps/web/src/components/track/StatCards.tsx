import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';

type Count = { done: number; total: number };

/**
 * Lesson and exercise progress counters under the progress panel (active members only).
 * The primary CTA lives once in TrackHeader so nothing competes with it (#246).
 */
export function StatCards({ lessons, exercises }: { lessons: Count; exercises: Count }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      <li>
        <CountCard icon="lesson" label="Bài học đã học" count={lessons} />
      </li>
      <li>
        <CountCard icon="exercise" label="Bài tập đã hoàn thành" count={exercises} />
      </li>
    </ul>
  );
}

function CountCard({ icon, label, count }: { icon: IconName; label: string; count: Count }) {
  return (
    <div className="surface h-full rounded-2xl p-5 shadow-sm">
      <p className="muted flex items-center gap-2 text-sm font-medium">
        <Icon name={icon} size="sm" />
        {label}
      </p>
      <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
        {count.done}
        <span className="muted text-lg font-medium">/{count.total}</span>
      </p>
    </div>
  );
}
