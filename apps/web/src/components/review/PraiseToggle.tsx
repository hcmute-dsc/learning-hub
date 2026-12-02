'use client';

import type { ReviewPraiseView } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Icon } from '@/components/ui/Icon';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Khen bài này" on a finished, approved review (learning-hub#156), for its reviewer and
 * admins (canPraise in review-form.ts). The refreshed page shows the "Mentor khen" label.
 * Taking it back is allowed any time: a weekly digest already on Discord stays as posted.
 */
export function PraiseToggle({ reviewId, praised }: { reviewId: string; praised: boolean }) {
  const { run, busy, problem } = useMutation();
  return (
    <div className="mt-2 border-t border-[var(--border)] pt-2">
      <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm sm:min-h-0">
        <input
          type="checkbox"
          className="mt-1"
          checked={praised}
          disabled={busy}
          aria-busy={busy}
          onChange={(e) =>
            run(() =>
              sendJson<ReviewPraiseView>(`/reviews/${encodeURIComponent(reviewId)}/praise`, 'PUT', {
                praised: e.target.checked,
              }),
            )
          }
        />
        <span>
          <span className="inline-flex items-center gap-1 font-medium">
            <Icon name="praise" size="sm" className="text-warning" />
            Khen bài này
          </span>
          <span className="muted block text-xs">
            Thành viên thấy nhãn “Mentor khen”. Bản tin tuần nêu tên bài nếu thành viên bật bảng xếp
            hạng.
          </span>
        </span>
      </label>
      <ProblemAlert problem={problem} />
    </div>
  );
}
