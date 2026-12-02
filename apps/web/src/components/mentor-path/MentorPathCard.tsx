import Link from 'next/link';
import type { MentorPathView } from '@hub/shared';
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
 * "Lộ trình lên mentor" on the member's own profile (learning-hub#143). Rendered only when
 * the viewer is the owner, and the API returns only the caller's data, so nobody else sees
 * these numbers. A failed load leaves the card out; the rest of the profile still shows.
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
      <h2 id="mentor-path-heading" className="text-lg font-semibold">
        <span aria-hidden>🎓 </span>Lộ trình lên mentor
      </h2>
      <p className="muted mt-1">{mentorPathIntro(alreadyMentor)}</p>
      <ul className="mt-3 space-y-1.5">
        {view.conditions.map((c) => (
          <li key={c.key} className="flex items-start gap-2">
            <span aria-hidden>{c.met ? '✅' : '⬜'}</span>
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
          <Link href="/tracks" className="font-medium text-brand-600 hover:underline">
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
                  <p className="mt-1 rounded-lg bg-amber-50 px-3 py-2 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                    Góp ý của admin: {note}
                  </p>
                )}
                {track.state === 'can_apply' && (
                  <MentorApplyForm trackSlug={track.slug} trackTitle={track.title} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
