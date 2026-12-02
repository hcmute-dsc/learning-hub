'use client';

import { useState } from 'react';
import type { Me } from '@hub/shared';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { SettingToggle } from './SettingToggle';

/**
 * Appear on the term leaderboard or not (E14, ADR-08) → PUT /me/settings. Off by
 * default; turning it off removes the member from the board at the next read.
 */
export function LeaderboardToggle({ optedIn }: { optedIn: boolean }) {
  const { run, busy, problem } = useMutation();
  const [checked, setChecked] = useState(optedIn);
  const [saved, setSaved] = useState(false);

  async function toggle(next: boolean) {
    setChecked(next);
    setSaved(false);
    const res = await run(() => sendJson<Me>('/me/settings', 'PUT', { leaderboardOptIn: next }));
    if (res.ok) setSaved(true);
    else setChecked(!next);
  }

  return (
    <SettingToggle
      checked={checked}
      busy={busy}
      saved={saved}
      label="Hiện tôi trên bảng xếp hạng"
      description="Thành viên CLB thấy tên, ảnh và số bài bạn hoàn thành trong học kỳ. Tắt là bạn biến mất khỏi bảng ngay."
      onChange={toggle}
      problem={problem}
    />
  );
}
