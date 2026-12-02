import type { ReactNode } from 'react';
import Link from 'next/link';
import type { NextItem } from '@hub/shared';
import { itemHref } from '@/components/learn/links';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';

type Count = { done: number; total: number };

/**
 * Three cards under the progress panel, as on Exercism's track page: lessons read,
 * exercises completed, and the next thing to open.
 */
export function StatCards({
  lessons,
  exercises,
  next,
  enrolled,
}: {
  lessons: Count;
  exercises: Count;
  next: NextItem | null;
  enrolled: boolean;
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-3">
      <li>
        <CountCard icon="lesson" label="Bài học đã học" count={lessons} />
      </li>
      <li>
        <CountCard icon="exercise" label="Bài tập đã hoàn thành" count={exercises} />
      </li>
      <li>
        <NextCard next={next} enrolled={enrolled} />
      </li>
    </ul>
  );
}

function CardShell({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`surface h-full rounded-2xl p-5 shadow-sm ${className}`}>{children}</div>;
}

function CountCard({ icon, label, count }: { icon: IconName; label: string; count: Count }) {
  return (
    <CardShell>
      <p className="muted flex items-center gap-2 text-sm font-medium">
        <Icon name={icon} size="sm" />
        {label}
      </p>
      <p className="mt-2 font-mono text-3xl font-bold tabular-nums">
        {count.done}
        <span className="muted text-lg font-medium">/{count.total}</span>
      </p>
    </CardShell>
  );
}

function NextCard({ next, enrolled }: { next: NextItem | null; enrolled: boolean }) {
  if (!next) {
    return (
      <CardShell>
        <p className="muted text-sm font-medium">Tiếp theo</p>
        <p className="mt-2 font-semibold">
          {enrolled ? 'Bạn đã làm hết mọi bài.' : 'Lộ trình này chưa có nội dung.'}
        </p>
      </CardShell>
    );
  }
  return (
    <Link
      href={itemHref(next)}
      className="surface lift press group/card flex h-full flex-col rounded-2xl border-brand-line p-5 shadow-sm"
    >
      <span className="text-sm font-medium text-brand">
        {enrolled ? 'Tiếp theo' : 'Bắt đầu với'}
        <span className="sr-only"> ({next.kind === 'lesson' ? 'bài học' : 'bài tập'})</span>
      </span>
      <span className="mt-2 flex items-start justify-between gap-2 font-semibold leading-snug">
        {next.title}
        <Icon
          name="next"
          size="sm"
          className="mt-0.5 text-brand transition-transform duration-150 group-hover/card:translate-x-0.5"
        />
      </span>
    </Link>
  );
}
