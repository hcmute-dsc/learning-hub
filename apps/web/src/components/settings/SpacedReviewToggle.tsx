'use client';

import { useState } from 'react';
import type { SpacedReviewSettings } from '@hub/shared';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { SettingToggle } from './SettingToggle';

/**
 * Turn "Ôn tập 5 phút" on or off (learning-hub#141) → PUT /me/spaced-review/settings. Off
 * hides the dashboard widget; the cards and their schedule are kept for when it is back on.
 */
export function SpacedReviewToggle({ enabled }: { enabled: boolean }) {
  const { run, busy, problem } = useMutation();
  const [checked, setChecked] = useState(enabled);
  const [saved, setSaved] = useState(false);

  async function toggle(next: boolean) {
    setChecked(next);
    setSaved(false);
    const res = await run(() =>
      sendJson<SpacedReviewSettings>('/me/spaced-review/settings', 'PUT', { enabled: next }),
    );
    if (res.ok) setSaved(true);
    else setChecked(!next);
  }

  return (
    <SettingToggle
      checked={checked}
      busy={busy}
      saved={saved}
      label="Hiện Ôn tập 5 phút"
      description="Tắt thì mục ôn tập biến mất khỏi bảng điều khiển. Lịch ôn của bạn vẫn được giữ."
      onChange={toggle}
      problem={problem}
    />
  );
}
