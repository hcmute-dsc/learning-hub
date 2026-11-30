import type { Metadata } from 'next';
import Link from 'next/link';
import type { SpacedReviewSession } from '@hub/shared';
import { ReviewSession } from '@/components/spaced-review/ReviewSession';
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
      <header>
        <h1 className="text-2xl font-bold">Ôn tập 5 phút</h1>
        <p className="muted mt-1 text-sm">
          Ôn lại thuật ngữ và câu quiz của những bài bạn đã học. Nhớ thì thẻ quay lại sau 1, 3, 7
          rồi 21 ngày; quên thì ngày mai gặp lại. Không tính vào bảng xếp hạng.
        </p>
      </header>

      {!session.enabled ? (
        <p className="surface rounded-2xl p-5 text-sm">
          Bạn đã tắt ôn tập.{' '}
          <Link href="/settings#spaced-review" className="text-brand-600 hover:underline">
            Bật lại trong cài đặt
          </Link>
          .
        </p>
      ) : session.cards.length === 0 ? (
        <p className="surface rounded-2xl p-5 text-sm">
          Hôm nay không có thẻ nào cần ôn. Thẻ đến từ bài học và quiz bạn đã hoàn thành.{' '}
          <Link href="/dashboard" className="text-brand-600 hover:underline">
            Về bảng điều khiển
          </Link>
        </p>
      ) : (
        <ReviewSession cards={session.cards} />
      )}
    </div>
  );
}
