'use client';

import { useState } from 'react';
import type { SpacedReviewSettings } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * Turn "Ôn tập 5 phút" on or off (learning-hub#141) → PUT /me/spaced-review/settings. Off
 * hides the dashboard widget; the cards and their schedule are kept for when it is back on.
 */
export function SpacedReviewToggle({ enabled }: { enabled: boolean }) {
  const { run, busy, problem } = useMutation();
  const [checked, setChecked] = useState(enabled);

  async function toggle(next: boolean) {
    setChecked(next);
    const res = await run(() =>
      sendJson<SpacedReviewSettings>('/me/spaced-review/settings', 'PUT', { enabled: next }),
    );
    if (!res.ok) setChecked(!next);
  }

  return (
    <div className="mt-4">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          disabled={busy}
          onChange={(e) => toggle(e.target.checked)}
          className="mt-1 size-4 shrink-0 accent-brand-600"
        />
        <span>
          <span className="font-medium">Hiện Ôn tập 5 phút</span>
          <span className="muted block text-sm">
            Tắt thì mục ôn tập biến mất khỏi bảng điều khiển. Lịch ôn của bạn vẫn được giữ.
          </span>
        </span>
      </label>
      <ProblemAlert problem={problem} />
    </div>
  );
}
