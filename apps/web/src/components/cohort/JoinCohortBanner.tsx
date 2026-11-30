'use client';

import Link from 'next/link';
import type { CohortInvite } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { sendJson } from '@/lib/client-api';
import { useMutation } from '@/lib/use-mutation';
import { cohortPageHref, formatDay } from './cohort-format';

/**
 * Shown on /tracks/<slug>?cohort=<code> (learning-hub#134). Joining enrolls the member
 * when needed (POST /tracks/:slug/cohort); the API refuses an ended cohort.
 */
export function JoinCohortBanner({ slug, invite }: { slug: string; invite: CohortInvite }) {
  const { run, busy, problem } = useMutation();
  const dates = `${formatDay(invite.startsOn)} – ${formatDay(invite.endsOn)}`;

  return (
    <section
      aria-label="Lời mời tham gia đợt học"
      className="rounded-xl border border-brand-500/40 bg-brand-50 p-4 dark:bg-white/5"
    >
      {invite.joined ? (
        <p>
          Bạn đang ở trong đợt <strong>{invite.title}</strong> ({dates}).{' '}
          <Link href={cohortPageHref(slug)} className="font-medium underline">
            Xem tiến độ của đợt
          </Link>
        </p>
      ) : invite.ended ? (
        <p>
          Đợt <strong>{invite.title}</strong> ({dates}) đã kết thúc. Bạn vẫn có thể tự học lộ trình
          này.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Tham gia đợt <strong>{invite.title}</strong> ({dates}) để học cùng mọi người theo mốc
            từng tuần.
          </p>
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={() =>
              run(() =>
                sendJson(`/tracks/${encodeURIComponent(slug)}/cohort`, 'POST', {
                  code: invite.code,
                }),
              )
            }
            className="press rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Đang tham gia…' : `Tham gia đợt ${invite.title}`}
          </button>
        </div>
      )}
      <ProblemAlert problem={problem} />
    </section>
  );
}
