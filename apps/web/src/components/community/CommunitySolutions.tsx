import Link from 'next/link';
import type { CommunitySolutions as CommunitySolutionsView } from '@hub/shared';
import { Avatar } from '@/components/ui/Avatar';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { communityNote, communityTitle, SOLUTION_LINK_LABEL } from './community-format';

/**
 * "Lời giải cộng đồng" on an exercise page (learning-hub#40, like Exercism's community
 * solutions): the work other members chose to share, one per member. The API sends the
 * solutions only to members who completed the exercise (and to mentors and admins), so a
 * member who has not solved it sees the count and why it is locked. Folded by default, so
 * it never sits between the member and their own work. Quiz and self-check exercises have
 * nothing to share, so the section is left out there.
 */
export async function CommunitySolutions({ exerciseId }: { exerciseId: string }) {
  let view: CommunitySolutionsView;
  try {
    view = (
      await api<{ data: CommunitySolutionsView }>(
        `/exercises/${encodeURIComponent(exerciseId)}/community-solutions`,
      )
    ).data;
  } catch (err) {
    if (!(err instanceof ApiError)) throw err; // redirects to /login keep working
    return null; // an extra section: the exercise page still works without it
  }
  if (!view.applies) return null;

  return (
    <details className="surface rounded-2xl p-5">
      <summary className="cursor-pointer text-lg font-semibold">
        <span aria-hidden>🌱 </span>
        {communityTitle(view.total)}
        {!view.unlocked && <span aria-hidden> 🔒</span>}
      </summary>
      <p className="muted mt-2 text-sm">{communityNote(view)}</p>

      {view.solutions.length > 0 && (
        <ul className="mt-4 divide-y divide-[var(--border)] text-sm">
          {view.solutions.map((s) => (
            <li key={s.submissionId} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <Avatar src={s.member.avatarUrl} size={24} />
              <Link
                href={`/u/${encodeURIComponent(s.member.githubLogin)}`}
                className="font-medium hover:underline"
              >
                {s.member.displayName}
              </Link>
              <span className="muted font-mono text-xs">@{s.member.githubLogin}</span>
              {s.mine && (
                <span className="rounded bg-brand-50 px-1.5 text-xs text-brand-700 dark:bg-brand-950 dark:text-brand-200">
                  Của bạn
                </span>
              )}
              <time dateTime={s.submittedAt} className="muted text-xs">
                {formatDateTime(s.submittedAt)}
              </time>
              <a
                href={s.sourceUrl}
                rel="noopener noreferrer nofollow"
                target="_blank"
                className="ml-auto text-xs underline underline-offset-2 hover:text-brand-700"
              >
                {SOLUTION_LINK_LABEL[s.sourceType]}
                <span className="sr-only"> của {s.member.githubLogin}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
