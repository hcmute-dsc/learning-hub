import type { Metadata } from 'next';
import type { Paginated, RoadmapView, TrackProgress, TrackSummary } from '@hub/shared';
import { CatalogToolbar } from '@/components/catalog/CatalogToolbar';
import { TrackCard } from '@/components/catalog/TrackCard';
import {
  hasFilters,
  isStarterTrack,
  parseFilters,
  progressBySlug,
  sortTracksForCatalog,
  tracksQuery,
} from '@/components/catalog/catalog';
import { tracksWithPrerequisites } from '@/components/roadmap/roadmap';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { PageHeader } from '@/components/ui/PageHeader';
import { api, getMe } from '@/lib/api';
import { CLUB_LINKS, isExternalHref } from '@/lib/club';
import { publicPageMetadata } from '@/lib/seo';

/** Public (learning-hub#165). A filtered list points search engines at the full one. */
export const metadata: Metadata = publicPageMetadata({
  title: 'Lộ trình',
  description:
    'Các lộ trình học lập trình miễn phí của HCMUTE DSC: bài học ngắn, bài tập thực hành nộp qua GitHub và góp ý từ mentor.',
  path: '/tracks',
});

const NO_ENROLLMENTS = { data: [] as TrackProgress[] };

/** Track catalog (#243, #266, #269, #270): PageHeader, collapsible topic chips, starter sort. */
export default async function TracksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; level?: string; tag?: string | string[] }>;
}) {
  const filters = parseFilters(await searchParams);
  const me = await getMe();
  const [{ data: tracks, page }, { data: enrollments }, { data: tags }, roadmap] =
    await Promise.all([
      api<Paginated<TrackSummary>>(`/tracks?${tracksQuery(filters)}`),
      // visitors and accounts waiting for approval have no enrollments to show
      me?.status === 'active'
        ? api<{ data: TrackProgress[] }>('/me/enrollments')
        : Promise.resolve(NO_ENROLLMENTS),
      api<{ data: string[] }>('/tracks/tags'),
      api<{ data: RoadmapView }>('/roadmap')
        .then((r) => r.data)
        .catch(() => null),
    ]);
  const progress = progressBySlug(enrollments);
  const filtered = hasFilters(filters);
  const withPrereqs = roadmap ? tracksWithPrerequisites(roadmap) : undefined;
  const ordered = sortTracksForCatalog(tracks, filters, withPrereqs);
  const gitGuideExternal = isExternalHref(CLUB_LINKS.gitGuide);

  return (
    <section className="space-y-6">
      <PageHeader
        title="Lộ trình học"
        description="Mỗi lộ trình gồm bài học ngắn và bài tập thực hành, do chính thành viên CLB viết và review."
        actions={
          <ButtonLink href="/roadmap" variant="secondary" size="sm">
            <Icon name="roadmap" size="sm" />
            Xem bản đồ học
          </ButtonLink>
        }
      />

      <p className="muted text-sm">
        Mới bắt đầu? Chọn lộ trình gắn nhãn{' '}
        <strong className="font-medium text-[var(--text)]">Không cần biết trước</strong>, hoặc bắt
        đầu với{' '}
        <a
          href={CLUB_LINKS.gitGuide}
          {...(gitGuideExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
        >
          lộ trình Git &amp; GitHub cơ bản
          {gitGuideExternal && <Icon name="external" size="sm" />}
        </a>
        .
      </p>

      <CatalogToolbar filters={filters} tags={tags} total={page.total} />

      {ordered.length === 0 ? (
        <EmptyState
          icon="track"
          title={filtered ? 'Không có lộ trình nào khớp bộ lọc' : 'Chưa có lộ trình nào'}
          description={
            filtered
              ? 'Thử xóa bớt từ khóa hoặc chủ đề để xem lại toàn bộ danh sách.'
              : 'CLB đang cập nhật lộ trình mới. Bạn cũng có thể đề xuất hoặc đóng góp một lộ trình.'
          }
          action={
            filtered ? (
              <ButtonLink href="/tracks" variant="secondary">
                Bỏ lọc
              </ButtonLink>
            ) : (
              <ButtonLink href={CLUB_LINKS.contribute} variant="secondary">
                Đóng góp lộ trình mới
              </ButtonLink>
            )
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map((track) => (
            <li key={track.id}>
              <TrackCard
                track={track}
                filters={filters}
                percent={progress.get(track.slug)}
                starter={isStarterTrack(track, withPrereqs)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
