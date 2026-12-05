import Link from 'next/link';
import type { TrackContributor } from '@hub/shared';
import { Avatar } from '@/components/ui/Avatar';

/**
 * "Người đóng góp" on the guest track page (learning-hub#337): the maintainers of track.yaml,
 * with their avatar. Shown only to visitors (the page decides); members see no change.
 * A maintainer without a Hub account has no profile to link to, so only the login shows.
 */
export function TrackContributors({ contributors }: { contributors: TrackContributor[] }) {
  if (contributors.length === 0) return null;
  return (
    <section aria-labelledby="track-contributors-title" className="surface rounded-xl p-4 sm:p-5">
      <h2 id="track-contributors-title" className="font-semibold">
        Người đóng góp
      </h2>
      <p className="muted mt-1 text-sm">Những người viết và duy trì lộ trình này.</p>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {contributors.map((c) => (
          <li key={c.githubLogin}>
            <ContributorLink contributor={c} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ContributorLink({ contributor: c }: { contributor: TrackContributor }) {
  const body = (
    <>
      <Avatar src={c.avatarUrl} size={28} />
      <span className="font-medium">{c.displayName}</span>
      <span className="muted text-sm">@{c.githubLogin}</span>
    </>
  );
  if (!c.hasProfile) return <span className="flex items-center gap-2">{body}</span>;
  return (
    <Link
      href={`/u/${encodeURIComponent(c.githubLogin)}`}
      prefetch={false}
      className="flex items-center gap-2 hover:underline"
    >
      {body}
    </Link>
  );
}
