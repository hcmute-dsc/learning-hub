'use client';

import { useState } from 'react';
import type { NotificationSettings } from '@hub/shared';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { digestHint } from './email-digest';
import { SettingToggle } from './SettingToggle';

/**
 * "Email tóm tắt" switch → PUT /me/notifications/settings (learning-hub#49).
 * Off by default. Disabled with a reason when email is not ready or the account
 * has no email; turning it off is always possible.
 */
export function EmailDigestToggle({ settings }: { settings: NotificationSettings }) {
  const { run, busy, problem } = useMutation();
  const [on, setOn] = useState(settings.emailDigest);
  const [saved, setSaved] = useState(false);
  const hint = digestHint(settings);
  const canTurnOn = settings.emailAvailable && settings.hasEmail;

  async function change(next: boolean) {
    setOn(next);
    setSaved(false);
    const res = await run(() =>
      sendJson<NotificationSettings>('/me/notifications/settings', 'PUT', { emailDigest: next }),
    );
    if (res.ok) setSaved(true);
    else setOn(!next);
  }

  return (
    <SettingToggle
      checked={on}
      disabled={!on && !canTurnOn}
      busy={busy}
      saved={saved}
      label="Email tóm tắt mỗi ngày"
      description={hint}
      descriptionId="digest-hint"
      onChange={change}
      problem={problem}
    />
  );
}
