'use client';

import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * "Chia sẻ lời giải" on one of the member's finished submissions (learning-hub#40). Off by
 * default; turning it off takes the submission off "Lời giải cộng đồng" at once. The page
 * reloads its data afterwards, so the checkbox shows what the API stored.
 */
export function ShareSolutionToggle({
  submissionId,
  shared,
}: {
  submissionId: string;
  shared: boolean;
}) {
  const { run, busy, problem } = useMutation();

  return (
    <div className="mt-2">
      <label className="inline-flex cursor-pointer items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={shared}
          disabled={busy}
          onChange={(e) =>
            void run(() =>
              sendJson(`/submissions/${encodeURIComponent(submissionId)}/share`, 'PUT', {
                shared: e.target.checked,
              }),
            )
          }
          className="h-4 w-4 accent-brand-600"
        />
        <span>
          Chia sẻ lời giải
          <span className="muted">
            {shared
              ? ' · đang hiện cho các bạn đã làm xong bài này'
              : ' · các bạn đã làm xong bài này sẽ xem được link bài nộp'}
          </span>
        </span>
      </label>
      <ProblemAlert problem={problem} />
    </div>
  );
}
