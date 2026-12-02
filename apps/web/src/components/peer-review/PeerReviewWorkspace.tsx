'use client';

import { useState } from 'react';
import type { PeerReviewInvite } from '@hub/shared';
import { Alert } from '@/components/ui/Alert';
import { Icon } from '@/components/ui/Icon';
import { formatDateTime } from '@/lib/format';
import { peerReviewSentMessage } from './peer-review';
import { PeerReviewForm } from './PeerReviewForm';

/**
 * Stays mounted across router.refresh() so the "Đã gửi góp ý (N/M bài hôm nay)." banner
 * does not disappear when the next candidate loads (#261).
 */
export function PeerReviewWorkspace({ invite }: { invite: PeerReviewInvite }) {
  const [sentBanner, setSentBanner] = useState<string | null>(null);
  const { candidate } = invite;

  return (
    <div className="mt-3 space-y-3">
      <div aria-live="polite">{sentBanner && <Alert tone="success">{sentBanner}</Alert>}</div>

      {invite.blocker ? (
        <p className="text-sm">{invite.blocker}</p>
      ) : !candidate ? (
        <p className="text-sm">Hiện chưa có bài nào của bạn khác đang chờ review.</p>
      ) : (
        <div className="space-y-2 rounded-lg border border-[var(--border)] p-3 text-sm">
          <p className="muted text-xs">
            Bài nộp lần {candidate.attempt} ·{' '}
            <time dateTime={candidate.submittedAt}>{formatDateTime(candidate.submittedAt)}</time>
          </p>
          {candidate.sourceUrl && (
            <p className="break-all">
              <a
                href={candidate.sourceUrl}
                rel="noopener noreferrer"
                target="_blank"
                className="inline-flex items-center gap-1 font-mono font-medium underline underline-offset-2 hover:text-brand"
              >
                {candidate.sourceUrl}
                <Icon name="external" size="sm" />
              </a>
            </p>
          )}
          {candidate.note && (
            <blockquote className="border-l-2 border-[var(--border)] pl-3 whitespace-pre-line">
              {candidate.note}
            </blockquote>
          )}
          <PeerReviewForm
            key={candidate.submissionId}
            submissionId={candidate.submissionId}
            rubric={invite.rubric}
            onSuccess={() =>
              setSentBanner(peerReviewSentMessage(invite.doneToday, invite.dailyLimit))
            }
          />
        </div>
      )}
    </div>
  );
}
