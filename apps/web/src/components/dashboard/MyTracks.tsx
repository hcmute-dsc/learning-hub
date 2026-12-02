import Link from 'next/link';
import type { TrackProgress } from '@hub/shared';
import { EnrollmentCard } from '@/components/learn/EnrollmentCard';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';

/** Main column of the dashboard: every enrolled track with its progress. */
export function MyTracks({ enrollments }: { enrollments: TrackProgress[] }) {
  return (
    <section aria-labelledby="my-tracks" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="my-tracks" className="text-xl font-semibold">
          Lộ trình của bạn{' '}
          <span className="muted font-mono text-sm font-normal tabular-nums">
            ({enrollments.length})
          </span>
        </h2>
        <Link
          href="/tracks"
          className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline"
        >
          Xem tất cả
          <Icon name="next" size="sm" />
        </Link>
      </div>
      {enrollments.length === 0 ? (
        <EmptyState
          icon="track"
          title="Bạn chưa tham gia lộ trình nào"
          description="Chọn một lộ trình để có bài học, bài tập và tiến độ của riêng bạn."
          action={
            <ButtonLink href="/tracks" variant="secondary">
              Khám phá lộ trình
            </ButtonLink>
          }
        />
      ) : (
        <ul className="surface divide-y divide-[var(--border)] overflow-hidden rounded-2xl shadow-sm">
          {enrollments.map((track) => (
            <li key={track.trackId}>
              <EnrollmentCard track={track} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
