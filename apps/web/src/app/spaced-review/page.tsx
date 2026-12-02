import type { Metadata } from 'next';
import type { SpacedReviewSession } from '@hub/shared';
import { ReviewSession } from '@/components/spaced-review/ReviewSession';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Ôn tập 5 phút' };

/**
 * "Ôn tập 5 phút" (learning-hub#141): up to 10 cards due today, from the glossary of lessons
 * you completed and the questions of quizzes you completed. Opening the page creates the
 * cards. Personal practice: not counted on the leaderboard.
 */
export default async function SpacedReviewPage() {
  const { data: session } = await api<{ data: SpacedReviewSession }>('/me/spaced-review');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Ôn tập 5 phút"
        description="Ôn lại thuật ngữ và câu quiz của những bài bạn đã học. Nhớ thì thẻ quay lại sau 1, 3, 7 rồi 21 ngày; quên thì ngày mai gặp lại. Không tính vào bảng xếp hạng."
      />

      {!session.enabled ? (
        <EmptyState
          icon="spacedReview"
          title="Bạn đang tắt Ôn tập 5 phút"
          description="Bật lại để hệ thống tạo thẻ ôn thuật ngữ và câu quiz từ các bài bạn đã hoàn thành."
          action={
            <ButtonLink href="/settings#spaced-review" variant="secondary" size="sm">
              Bật lại trong Cài đặt
            </ButtonLink>
          }
        />
      ) : session.cards.length === 0 ? (
        <EmptyState
          icon="done"
          title="Hôm nay không có thẻ nào cần ôn"
          description="Thẻ ôn tập đến từ thuật ngữ trong bài học và câu quiz bạn đã hoàn thành."
          action={
            <ButtonLink href="/dashboard" variant="secondary" size="sm">
              Về bảng điều khiển
            </ButtonLink>
          }
        />
      ) : (
        <ReviewSession cards={session.cards} />
      )}
    </div>
  );
}
