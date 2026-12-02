import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { Paginated, TrackProgress, TrackSummary } from '@hub/shared';
import { CatalogToolbar } from '@/components/catalog/CatalogToolbar';
import { TrackCard } from '@/components/catalog/TrackCard';
import {
  hasFilters,
  parseFilters,
  progressBySlug,
  tracksQuery,
} from '@/components/catalog/catalog';
import { api, getMe } from '@/lib/api';
import { CLUB_LINKS } from '@/lib/club';
import { publicPageMetadata } from '@/lib/seo';

/** Public (learning-hub#165). A filtered list points search engines at the full one. */
export const metadata: Metadata = publicPageMetadata({
  title: 'Lộ trình',
  description:
    'Các lộ trình học lập trình miễn phí của HCMUTE DSC: bài học ngắn, bài tập thực hành nộp qua GitHub và góp ý từ mentor.',
  path: '/tracks',
});

const NO_ENROLLMENTS = { data: [] as TrackProgress[] };

/** Track catalog, laid out like Exercism's /tracks: hero, toolbar, grid of cards. */
export default async function TracksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; level?: string; tag?: string | string[] }>;
}) {
  const filters = parseFilters(await searchParams);
  const me = await getMe();
  const [{ data: tracks, page }, { data: enrollments }, { data: tags }] = await Promise.all([
    api<Paginated<TrackSummary>>(`/tracks?${tracksQuery(filters)}`),
    // visitors and accounts waiting for approval have no enrollments to show
    me?.status === 'active'
      ? api<{ data: TrackProgress[] }>('/me/enrollments')
      : Promise.resolve(NO_ENROLLMENTS),
    api<{ data: string[] }>('/tracks/tags'),
  ]);
  const progress = progressBySlug(enrollments);
  const filtered = hasFilters(filters);

  return (
    <section>
      <header className="motion-fade-up text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {filtered ? (
            'Lộ trình học của CLB'
          ) : (
            <>
              <span className="text-brand-600">{page.total} lộ trình</span> để bạn học bằng cách làm
            </>
          )}
        </h1>
        <p className="muted mx-auto mt-3 max-w-xl">
          Mỗi lộ trình gồm bài học ngắn và bài tập thực hành, do chính thành viên CLB viết và
          review.
        </p>
        <p className="mt-2 text-sm">
          Chưa biết học gì trước?{' '}
          <Link href="/roadmap" className="font-medium text-brand-600 hover:underline">
            Xem bản đồ học →
          </Link>
        </p>
      </header>

      <div className="mt-8">
        <CatalogToolbar filters={filters} tags={tags} total={page.total} />
      </div>

      {tracks.length === 0 ? (
        // FRONTEND-DESIGN §8: an empty state always says what to do next.
        <div className="motion-fade-up mt-12 text-center">
          <span aria-hidden className="text-5xl">
            🔭
          </span>
          <p className="muted mt-3">
            Không có lộ trình nào khớp. Thử bỏ bộ lọc, hoặc{' '}
            <a className="font-medium text-brand-600 underline" href={CLUB_LINKS.contribute}>
              đóng góp một lộ trình mới
            </a>
            .
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tracks.map((track, index) => (
            <li
              key={track.id}
              className="motion-fade-up"
              style={{ '--i': index + 2 } as CSSProperties}
            >
              <TrackCard track={track} filters={filters} percent={progress.get(track.slug)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
