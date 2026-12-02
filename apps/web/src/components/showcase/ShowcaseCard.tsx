import Link from 'next/link';
import type { ShowcaseEntry } from '@hub/shared';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { formatLongDate } from '@/lib/format';
import { RemoveEntryButton } from './RemoveEntryButton';
import { linkLabel } from './showcase';

/**
 * One project on /showcase and on a profile (learning-hub#140): its name, the member, the
 * track, the description, and the repo and demo links. Links are https only (the API
 * checks them) and open in a new tab without passing the page along (noopener).
 */
export function ShowcaseCard({ entry }: { entry: ShowcaseEntry }) {
  return (
    <article className="surface lift flex h-full flex-col gap-3 rounded-2xl p-5">
      <header className="space-y-1">
        <p className="text-xs font-semibold tracking-wide text-brand-600 uppercase">
          {entry.track.title}
        </p>
        <h3 className="text-lg font-semibold break-words">{entry.title}</h3>
        <p className="flex items-center gap-2 text-sm">
          <Avatar src={entry.member.avatarUrl} size={24} />
          <Link
            href={`/u/${entry.member.githubLogin}`}
            className="min-w-0 truncate font-medium hover:text-brand-600 hover:underline"
          >
            {entry.member.displayName}
          </Link>
          <span className="muted shrink-0">
            · <time dateTime={entry.publishedAt}>{formatLongDate(entry.publishedAt)}</time>
          </span>
        </p>
      </header>

      <p className="text-sm break-words whitespace-pre-line">{entry.description}</p>

      <ul className="mt-auto space-y-1 text-sm">
        <li className="flex items-center gap-2">
          <Icon name="project" size="sm" className="muted" />
          <span className="sr-only">Mã nguồn: </span>
          <a
            href={entry.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-w-0 font-mono break-all text-brand hover:underline"
          >
            {linkLabel(entry.repoUrl)}
          </a>
        </li>
        {entry.demoUrl && (
          <li className="flex items-center gap-2">
            <Icon name="website" size="sm" className="muted" />
            <span className="sr-only">Bản demo: </span>
            <a
              href={entry.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 font-mono break-all text-brand hover:underline"
            >
              {linkLabel(entry.demoUrl)}
            </a>
          </li>
        )}
      </ul>

      {entry.canRemove && <RemoveEntryButton entryId={entry.id} title={entry.title} />}
    </article>
  );
}
