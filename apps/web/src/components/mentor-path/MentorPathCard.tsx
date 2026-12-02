import Link from 'next/link';
import type { MentorPathView } from '@hub/shared';
import { Icon } from '@/components/ui/Icon';
import { api, ApiError } from '@/lib/api';
import { MentorApplyForm } from './MentorApplyForm';
import {
  conditionLabel,
  mentorPathEmptyText,
  mentorPathIntro,
  rejectionNote,
  trackStatusText,
} from './mentor-path';

/**
 * "Lộ trình lên mentor" on the member's own profile (learning-hub#143, #261).
 */
export async function MentorPathCard({ isMentor = false }: { isMentor?: boolean }) {
  let view: MentorPathView;
  try {
    view = (await api<{ data: MentorPathView }>('/me/mentor-path')).data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err; // redirects to /login keep working
    return null;
  }
  const alreadyMentor = isMentor || view.tracks.some((t) => t.state === 'mentor');

  return (
    <section
      id="mentor-path"
      aria-labelledby="mentor-path-heading"
      className="surface scroll-mt-20 rounded-2xl p-5 text-sm sm:p-6"
    >
      <h2 id="mentor-path-heading" className="flex items-center gap-2 text-lg font-semibold">
        <Icon name="mentorPath" size="md" className="text-brand" />
        Lộ trình lên mentor
      </h2>
      <p className="muted mt-1">{mentorPathIntro(alreadyMentor)}</p>
      <ul className="mt-3 space-y-1.5">
        {view.conditions.map((c) => (
          <li key={c.key} className="flex items-start gap-2">
            {c.met ? (
              <Icon name="done" size="sm" className="mt-0.5 text-success" />
            ) : (
              <span
                aria-hidden
                className="mt-1 inline-block size-3.5 shrink-0 rounded-full border-2 border-[var(--border)]"
              />
            )}
            <span>
              {conditionLabel(c)}
              <span className="sr-only">{c.met ? ' (đã đạt)' : ' (chưa đạt)'}</span>
            </span>
          </li>
        ))}
      </ul>

      {view.tracks.length === 0 ? (
        <p className="muted mt-4">
          {mentorPathEmptyText(alreadyMentor)}{' '}
          <Link href="/tracks" className="font-medium text-brand hover:underline">
            Xem lộ trình
          </Link>
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[var(--border)] border-t border-[var(--border)]">
          {view.tracks.map((track) => {
            const status = trackStatusText(track);
            const note = rejectionNote(track);
            return (
              <li key={track.slug} className="py-3">
                <p className="font-medium">{track.title}</p>
                {status && <p className="muted mt-0.5">{status}</p>}
                {note && (
                  <p className="mt-1 rounded-lg border border-warning-line bg-warning-soft px-3 py-2 text-warning">
                    Góp ý của admin: {note}
                  </p>
                )}
                {(track.state === 'can_apply' || track.state === 'pending') && (
                  <MentorApplyForm
                    trackSlug={track.slug}
                    trackTitle={track.title}
                    state={track.state}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
