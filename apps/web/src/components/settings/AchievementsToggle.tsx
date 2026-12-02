'use client';

import { useState } from 'react';
import type { Me } from '@hub/shared';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { SettingToggle } from './SettingToggle';

/**
 * Show or hide badges and the streak (PRD F12) → PUT /me/settings. Hidden means hidden
 * everywhere: the dashboard card and the profile, also for other members.
 */
export function AchievementsToggle({ show }: { show: boolean }) {
  const { run, busy, problem } = useMutation();
  const [checked, setChecked] = useState(show);
  const [saved, setSaved] = useState(false);

  async function toggle(next: boolean) {
    setChecked(next);
    setSaved(false);
    const res = await run(() => sendJson<Me>('/me/settings', 'PUT', { showAchievements: next }));
    if (res.ok) setSaved(true);
    else setChecked(!next);
  }

  return (
    <SettingToggle
      checked={checked}
      busy={busy}
      saved={saved}
      label="Hiện mục tiêu tuần, huy hiệu và chuỗi ngày học"
      description="Tắt thì mục tiêu tuần, huy hiệu và chuỗi ngày học bị ẩn trên bảng điều khiển và hồ sơ của bạn. Huy hiệu vẫn được ghi nhận, bật lại là thấy."
      onChange={toggle}
      problem={problem}
    />
  );
}
