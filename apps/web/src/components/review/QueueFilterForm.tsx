import Link from 'next/link';
import type { ReviewQueue } from '@hub/shared';
import { Button, ButtonLink } from '@/components/ui/Button';
import { isFiltered, queueQuery, type QueueFilter } from './queue-filter';

const FIELD = 'field bg-[var(--bg)] px-3 py-1.5';

/**
 * Track / mentee filter for the review queue (#250). A plain GET form: the filter lives in the
 * URL (`?track=&mentee=&myMentees=1`), survives a reload, can be shared, and works without
 * JavaScript. The quick toggle "Mentee của tôi" filters to all mentees assigned to this mentor.
 */
export function QueueFilterForm({
  filter,
  options,
}: {
  filter: QueueFilter;
  options: ReviewQueue['options'];
}) {
  // Logins match case-insensitively (as in the API), so ?mentee=tiennhm still selects TienNHM.
  const mentee =
    options.mentees.find((m) => m.githubLogin.toLowerCase() === filter.mentee?.toLowerCase())
      ?.githubLogin ?? '';
  const myMenteesHref = `/review${queueQuery({
    track: filter.track,
    mentee: null,
    myMentees: !filter.myMentees,
  })}`;

  return (
    <form method="get" className="flex flex-wrap items-center gap-2" aria-label="Lọc hàng đợi">
      {filter.myMentees && <input type="hidden" name="myMentees" value="1" />}
      <ButtonLink
        href={myMenteesHref}
        prefetch={false}
        variant={filter.myMentees ? 'primary' : 'secondary'}
        size="sm"
        aria-pressed={filter.myMentees}
      >
        Mentee của tôi
      </ButtonLink>

      <label htmlFor="track" className="ml-1 text-sm font-medium">
        Lộ trình
      </label>
      <select id="track" name="track" defaultValue={filter.track ?? ''} className={FIELD}>
        <option value="">Tất cả</option>
        {options.tracks.map((t) => (
          <option key={t.slug} value={t.slug}>
            {t.title}
          </option>
        ))}
      </select>

      {options.mentees.length > 0 && (
        <>
          <label htmlFor="mentee" className="ml-1 text-sm font-medium">
            Mentee
          </label>
          <select id="mentee" name="mentee" defaultValue={mentee} className={FIELD}>
            <option value="">Tất cả</option>
            {options.mentees.map((m) => (
              <option key={m.id} value={m.githubLogin}>
                {m.displayName} (@{m.githubLogin})
              </option>
            ))}
          </select>
        </>
      )}

      <Button type="submit" variant="secondary" size="sm">
        Lọc
      </Button>
      {isFiltered(filter) && (
        <Link href="/review" className="muted text-sm underline-offset-2 hover:underline">
          Bỏ lọc
        </Link>
      )}
    </form>
  );
}
