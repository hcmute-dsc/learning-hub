'use client';

import { useState } from 'react';
import type { Me } from '@hub/shared';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { SettingToggle } from './SettingToggle';

/**
 * Study reminders on or off (learning-hub#136) → PUT /me/settings. On by default; the
 * daily job skips members who turned them off.
 */
export function StudyRemindersToggle({ on }: { on: boolean }) {
  const { run, busy, problem } = useMutation();
  const [checked, setChecked] = useState(on);
  const [saved, setSaved] = useState(false);

  async function toggle(next: boolean) {
    setChecked(next);
    setSaved(false);
    const res = await run(() => sendJson<Me>('/me/settings', 'PUT', { studyReminders: next }));
    if (res.ok) setSaved(true);
    else setChecked(!next);
  }

  return (
    <SettingToggle
      checked={checked}
      busy={busy}
      saved={saved}
      label="Nhắc học lại"
      description="Khi bạn 5 ngày chưa học, chuông nhắc bài tiếp theo của lộ trình đang học. Tối đa 1 lần mỗi tuần cho mỗi lộ trình, và dừng sau 3 lần nếu bạn chưa quay lại."
      onChange={toggle}
      problem={problem}
    />
  );
}
