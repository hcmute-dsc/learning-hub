import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { ShowcaseList } from '@hub/shared';
import { ShowcaseCard } from '@/components/showcase/ShowcaseCard';
import { ShowcaseFilters } from '@/components/showcase/ShowcaseFilters';
import { parseShowcaseFilter, showcaseHref, showcaseSearch } from '@/components/showcase/showcase';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Trưng bày dự án' };

/**
 * The showcase (learning-hub#140, INFORMATION-ARCHITECTURE "Trưng bày dự án"): capstone
 * projects members chose to publish once a mentor approved them, newest first. Filter by
 * track and by cohort (đợt học); `?member=` lists one member's projects (link from their
 * profile). Signed-in members only, like the API.
 */
export default async function ShowcasePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filter = parseShowcaseFilter(await searchParams);
  const search = showcaseSearch(filter);
  const { data: list } = await api<{ data: ShowcaseList }>(
    `/showcase${search ? `?${search}` : ''}`,
  );
  const filtered = !!(filter.track || filter.cohort);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="motion-fade-up space-y-1">
        <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">
          🎨 Trưng bày dự án
        </p>
        <h1 className="text-2xl font-bold sm:text-3xl">Dự án cuối khóa của thành viên</h1>
        <p className="muted text-sm">
          Mỗi dự án đã được mentor duyệt. Xong dự án cuối khóa của một lộ trình, bạn có thể đăng nó
          ở trang bài tập đó.
        </p>
      </header>

      <ShowcaseFilters
        filter={filter}
        tracks={list.options.tracks}
        cohorts={list.options.cohorts}
      />

      {filter.member && (
        <p className="surface flex flex-wrap items-center gap-2 rounded-xl px-4 py-2 text-sm">
          <span>
            Đang xem dự án của <span className="font-medium">@{filter.member}</span>.
          </span>
          <Link
            href={showcaseHref({ ...filter, member: undefined })}
            className="text-brand-600 hover:underline"
          >
            Xem dự án của mọi người
          </Link>
        </p>
      )}

      {list.entries.length === 0 ? (
        filtered || filter.member ? (
          <EmptyState
            icon="project"
            title="Không có dự án nào khớp bộ lọc này"
            action={
              <ButtonLink href="/showcase" variant="secondary">
                Bỏ lọc
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState
            icon="project"
            title="Chưa có dự án nào"
            description="Dự án cuối khóa được mentor duyệt sẽ hiện ở đây."
            action={
              <ButtonLink href="/tracks" variant="secondary">
                Xem các lộ trình
              </ButtonLink>
            }
          />
        )
      ) : (
        <section aria-labelledby="projects-heading">
          <h2 id="projects-heading" className="sr-only">
            Danh sách dự án ({list.entries.length})
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.entries.map((entry, index) => (
              <li
                key={entry.id}
                className="motion-fade-up"
                style={{ '--i': Math.min(index, 8) } as CSSProperties}
              >
                <ShowcaseCard entry={entry} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
