'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { AdminMentorRow } from '@hub/shared';
import { ProblemAlert } from '@/components/exercise/ProblemAlert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { sendJson } from '@/lib/client-api';
import { formatLongDate } from '@/lib/format';
import { useMutation } from '@/lib/use-mutation';
import { tracksToAdd } from './mentor-tracks';

/**
 * Tracks one mentor looks after, editable in place by an admin (learning-hub#120, #277):
 * POST /admin/mentors/:id/tracks and DELETE /admin/mentors/:id/tracks/:slug. Removing is
 * not asked twice: the row stays as history and adding it back is one click.
 */
export function MentorTracksCell({
  row,
  tracks,
}: {
  row: AdminMentorRow;
  tracks: { slug: string; title: string }[];
}) {
  const options = tracksToAdd(tracks, row.tracks);
  const [picked, setPicked] = useState('');
  const [endingTrainee, setEndingTrainee] = useState<{ slug: string; title: string } | null>(null);
  const { run, busy, problem } = useMutation();
  const base = `/admin/mentors/${encodeURIComponent(row.mentor.id)}/tracks`;
  const who = `@${row.mentor.githubLogin}`;

  async function add() {
    if (!picked) return;
    const result = await run(() => sendJson(base, 'POST', { trackSlug: picked }));
    if (result.ok) setPicked('');
  }

  async function confirmEndTrainee() {
    if (!endingTrainee) return;
    const target = endingTrainee;
    const res = await run(() =>
      sendJson(`${base}/${encodeURIComponent(target.slug)}/trainee`, 'DELETE'),
    );
    if (res.ok) setEndingTrainee(null);
  }

  return (
    <div className="w-full min-w-0 space-y-2">
      {row.tracks.length === 0 ? (
        <p className="muted text-sm">Chưa phụ trách lộ trình nào.</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5" aria-label={`Lộ trình ${who} phụ trách`}>
          {row.tracks.map((t) => (
            <li
              key={t.slug}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] py-0.5 pl-2.5 pr-1 text-sm"
              title={`Từ ${formatLongDate(t.since)}`}
            >
              <Link href={`/tracks/${encodeURIComponent(t.slug)}`} className="hover:underline">
                {t.title}
              </Link>
              {t.trainee && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setEndingTrainee({ slug: t.slug, title: t.title })}
                  title={
                    t.guide
                      ? `Mentor hướng dẫn: ${t.guide.displayName}`
                      : 'Chưa có mentor hướng dẫn'
                  }
                  aria-label={`Kết thúc Mentor tập sự của ${who} ở lộ trình ${t.title}`}
                  className="press rounded-full bg-info-soft px-2 text-xs font-medium text-info hover:opacity-80 disabled:opacity-50"
                >
                  tập sự · kết thúc
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(() => sendJson(`${base}/${encodeURIComponent(t.slug)}`, 'DELETE'))
                }
                aria-label={`Bỏ ${who} khỏi lộ trình ${t.title}`}
                className="press grid size-6 place-items-center rounded-full hover:bg-brand-soft disabled:opacity-50"
              >
                <span aria-hidden>×</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {options.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <label className="sr-only" htmlFor={`add-track-${row.mentor.id}`}>
            Thêm lộ trình cho {who}
          </label>
          <select
            id={`add-track-${row.mentor.id}`}
            value={picked}
            disabled={busy}
            onChange={(e) => setPicked(e.target.value)}
            className="field max-w-full min-w-0 px-2 py-1"
          >
            <option value="">Chọn lộ trình…</option>
            {options.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.title}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={add}
            disabled={busy || !picked}
            aria-busy={busy}
          >
            Thêm
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={endingTrainee !== null}
        title="Kết thúc Mentor tập sự?"
        confirmLabel="Kết thúc tập sự"
        busy={busy}
        onConfirm={() => void confirmEndTrainee()}
        onCancel={() => setEndingTrainee(null)}
      >
        <p>
          Xác nhận kết thúc giai đoạn Mentor tập sự của <span className="font-medium">{who}</span> ở
          lộ trình <span className="font-medium">{endingTrainee?.title}</span>.
        </p>
      </ConfirmDialog>
      <ProblemAlert problem={problem} />
    </div>
  );
}
