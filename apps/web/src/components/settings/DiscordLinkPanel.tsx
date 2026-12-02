'use client';

import { useState } from 'react';
import type { DiscordLink, DiscordLinkResult } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { buttonClass } from '@/components/ui/button-styles';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { discordResultMessage } from './discord-link';

/**
 * "Kết nối Discord" (learning-hub#76, #275). Connecting is a full-page trip to Discord
 * (GET /me/discord/connect, scope `identify`); unlinking is DELETE /me/discord behind a
 * confirmation dialog. Both are written to the audit log by the API.
 */
export function DiscordLinkPanel({
  link,
  result,
}: {
  link: DiscordLink;
  result: DiscordLinkResult | null;
}) {
  const { run, busy, problem } = useMutation();
  const [username, setUsername] = useState(link.username);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const message = result ? discordResultMessage(result) : null;

  async function unlink() {
    const res = await run(() => sendJson<DiscordLink>('/me/discord', 'DELETE'));
    if (res.ok) {
      setUsername(null);
      setConfirmOpen(false);
    }
  }

  return (
    <div className="mt-4 space-y-3">
      {message && (
        <p
          role="status"
          className={`text-sm font-medium ${message.tone === 'ok' ? 'text-success' : 'text-danger'}`}
        >
          {message.text}
        </p>
      )}
      {username ? (
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Đã kết nối với <span className="font-medium">{username}</span>
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setConfirmOpen(true)}
            disabled={busy}
          >
            Hủy kết nối
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            title="Hủy kết nối Discord?"
            confirmLabel="Hủy kết nối"
            danger
            busy={busy}
            onConfirm={unlink}
            onCancel={() => setConfirmOpen(false)}
          >
            <p>
              Bạn sẽ không còn được tag tên trên Discord CLB khi lọt top 5 tuần. Bạn có thể kết nối
              lại bất cứ lúc nào.
            </p>
          </ConfirmDialog>
        </div>
      ) : link.available ? (
        // A plain link: the API answers with a redirect to Discord.
        <a
          href="/api/v1/me/discord/connect"
          className={buttonClass({ variant: 'primary', size: 'sm' })}
        >
          Kết nối Discord
        </a>
      ) : (
        <p className="muted text-sm italic">Tính năng kết nối Discord sắp có.</p>
      )}
      <ProblemAlert problem={problem} />
    </div>
  );
}
