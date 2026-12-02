import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { Me, ReviewQueue } from '@hub/shared';
import { PeerReportList } from '@/components/peer-review/PeerReportList';
import { QueueFilterForm } from '@/components/review/QueueFilterForm';
import { QueueStats } from '@/components/review/QueueStats';
import { ReviewQueueTable } from '@/components/review/ReviewQueueTable';
import { isFiltered, parseQueueFilter, queueQuery } from '@/components/review/queue-filter';
import { formatWaiting } from '@/components/review/review-form';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Review' };

/**
 * Mentor review queue (E7, #250): project submissions waiting for a mentor, oldest first,
 * filtered by track and/or mentee from the URL, with the mentor dashboard numbers.
 * Mentors and admins only; everyone else gets the 404 page (the API checks again).
 */
export default async function ReviewQueuePage({
  searchParams,
}: {
  searchParams: Promise<{
    track?: string | string[];
    mentee?: string | string[];
    myMentees?: string | string[];
  }>;
}) {
  const { data: me } = await api<{ data: Me }>('/auth/me');
  if (!me.roles.includes('mentor') && !me.roles.includes('admin')) notFound();
  const filter = parseQueueFilter(await searchParams);
  const { data: queue } = await api<{ data: ReviewQueue }>(`/reviews/queue${queueQuery(filter)}`);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Hàng đợi review"
        description={`Bài dự án đang chờ mentor, bài nộp sớm nhất ở trên. Mục tiêu: review trong ${formatWaiting(queue.targetHours)}. Mở “Xem” để đọc trước, hoặc bấm “Nhận review” để giữ bài.`}
      />

      <QueueStats stats={queue.stats} />
      {/* Reported peer advice (learning-hub#142); nothing when there is none. */}
      <PeerReportList />
      <QueueFilterForm filter={filter} options={queue.options} />

      {queue.items.length === 0 ? (
        isFiltered(filter) ? (
          <EmptyState
            icon="review"
            title="Không có bài nào khớp bộ lọc"
            description="Thử chọn lộ trình hoặc mentee khác, hoặc bỏ lọc để xem toàn bộ hàng đợi."
            action={
              <ButtonLink href="/review" variant="secondary" size="sm">
                Bỏ lọc
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState
            icon="done"
            title="Hết bài cần review"
            description="Khi thành viên nộp bài dự án, bài sẽ xuất hiện ở đây."
            action={
              <ButtonLink href="/dashboard" variant="secondary" size="sm">
                Về bảng điều khiển
              </ButtonLink>
            }
          />
        )
      ) : (
        <ReviewQueueTable items={queue.items} meId={me.id} />
      )}
    </section>
  );
}
