'use client';

import { useState } from 'react';
import type { Me } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';

/**
 * Study reminders on or off (learning-hub#136) → PUT /me/settings. On by default; the
 * daily job skips members who turned them off.
 */
export function StudyRemindersToggle({ on }: { on: boolean }) {
  const { run, busy, problem } = useMutation();
  const [checked, setChecked] = useState(on);

  async function toggle(next: boolean) {
    setChecked(next);
    const res = await run(() => sendJson<Me>('/me/settings', 'PUT', { studyReminders: next }));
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
          <span className="font-medium">Nhắc học lại</span>
          <span className="muted block text-sm">
            Khi bạn 5 ngày chưa học, chuông nhắc bài tiếp theo của lộ trình đang học. Tối đa 1 lần
            mỗi tuần cho mỗi lộ trình, và dừng sau 3 lần nếu bạn chưa quay lại.
          </span>
        </span>
      </label>
      <ProblemAlert problem={problem} />
    </div>
  );
}
