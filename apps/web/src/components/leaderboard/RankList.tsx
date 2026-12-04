import Link from 'next/link';
import type { LeaderboardRow } from '@hub/shared';
import { MemberAvatar } from './MemberAvatar';

/**
 * Ranks after the podium (4–10) and the viewer's own row (learning-hub#88); the whole
 * board when it has fewer than three people (learning-hub#321).
 */
export function RankList({
  rows,
  meId,
}: {
  rows: LeaderboardRow[];
  meId: string | null;
  /** kept optional for caller compatibility */
  start?: number;
}) {
  return (
    <ol className="space-y-2">
      {rows.map((row) => (
        <li key={row.user.id} className="lb-row" data-me={row.user.id === meId ? '' : undefined}>
          <span className="w-8 shrink-0 text-center font-semibold tabular-nums">{row.rank}</span>
          <MemberAvatar src={row.user.avatarUrl} name={row.user.displayName} size={36} />
          <Link
            href={`/u/${row.user.githubLogin}`}
            className="min-w-0 flex-1 font-medium break-words hover:underline"
          >
            {row.user.displayName}
          </Link>
          <span className="muted hidden text-sm tabular-nums sm:inline">{row.completed} bài</span>
          <span className="shrink-0 text-right font-semibold whitespace-nowrap tabular-nums">
            {row.score} điểm
          </span>
        </li>
      ))}
    </ol>
  );
}
