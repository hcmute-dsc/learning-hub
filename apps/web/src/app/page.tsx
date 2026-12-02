import type { Metadata } from 'next';
import Link from 'next/link';
import type { Paginated, RoadmapView, TrackProgress, TrackSummary } from '@hub/shared';
import { isStarterTrack, parseFilters, progressBySlug } from '@/components/catalog/catalog';
import { TrackCard } from '@/components/catalog/TrackCard';
import { CardGrid, type CardItem } from '@/components/home/CardGrid';
import { HomeHero, type HeroStats } from '@/components/home/HomeHero';
import { tracksWithPrerequisites } from '@/components/roadmap/roadmap';
import { JsonLd } from '@/components/seo/JsonLd';
import { api, getMe } from '@/lib/api';
import { CLUB_LINKS, CLUB_PROJECTS, CLUB_SHORT_NAME, SITE_NAME } from '@/lib/club';
import { publicPageMetadata, SITE_URL } from '@/lib/seo';

/** The front page anyone can open (learning-hub#165). */
export const metadata: Metadata = publicPageMetadata({
  description: `Học lập trình bằng cách làm cùng ${CLUB_SHORT_NAME}: lộ trình miễn phí như SQL, Git và GitHub, bài học ngắn, bài tập nộp qua GitHub và góp ý từ mentor.`,
  path: '/',
});

/** How many tracks the front page shows; the rest are one click away on /tracks. */
const HOME_TRACKS = 6;

/**
 * Published tracks from the public catalog. Fetches up to 50 so the hero stats reflect
 * the real catalog totals while the front page renders the first HOME_TRACKS cards.
 * The front page must still open when the API is down.
 */
async function loadHomeCatalog(): Promise<{ tracks: TrackSummary[]; stats: HeroStats | null }> {
  try {
    const res = await api<Paginated<TrackSummary>>('/tracks?pageSize=50');
    const all = res.data;
    const stats: HeroStats = {
      tracks: res.page.total,
      lessons: all.reduce((sum, t) => sum + t.lessonCount, 0),
      exercises: all.reduce((sum, t) => sum + t.exerciseCount, 0),
    };
    return { tracks: all.slice(0, HOME_TRACKS), stats };
  } catch {
    return { tracks: [], stats: null };
  }
}

/** Search engines read the site's name and its club from this (WebSite + Organization). */
const SITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: 'vi',
  publisher: { '@type': 'Organization', name: CLUB_SHORT_NAME, url: CLUB_LINKS.site },
};

const HOW_IT_WORKS: CardItem[] = [
  {
    iconName: 'lesson',
    tone: 'brand',
    title: 'Học ngắn, đúng trọng tâm',
    description: 'Bài học ngắn, có mục tiêu rõ ràng, dễ đọc trên cả điện thoại và máy tính.',
  },
  {
    iconName: 'exercise',
    tone: 'info',
    title: 'Làm bài tập qua GitHub',
    description:
      'Quiz, bài tự kiểm tra, hoặc bài code nộp bằng pull request trên chính repo GitHub của bạn.',
  },
  {
    iconName: 'review',
    tone: 'success',
    title: 'Nhận góp ý từ mentor CLB',
    description:
      'Chấm tự động kết quả và nhận góp ý cách viết tốt hơn từ anh chị mentor trong CLB.',
  },
];

const PROJECTS: CardItem[] = CLUB_PROJECTS.map((p) => ({
  iconName: p.iconName,
  tone: p.tone,
  title: p.label,
  description: p.description,
  link: { href: p.href, label: new URL(p.href).host },
}));

async function loadHomeEnrollments(): Promise<TrackProgress[]> {
  try {
    return (await api<{ data: TrackProgress[] }>('/me/enrollments')).data;
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const me = await getMe();
  const [{ tracks, stats }, enrollments, roadmap] = await Promise.all([
    loadHomeCatalog(),
    me?.status === 'active' ? loadHomeEnrollments() : Promise.resolve([]),
    api<{ data: RoadmapView }>('/roadmap')
      .then((r) => r.data)
      .catch(() => null),
  ]);
  const progress = progressBySlug(enrollments);
  const withPrereqs = roadmap ? tracksWithPrerequisites(roadmap) : undefined;
  const noFilters = parseFilters({});
  return (
    <>
      <JsonLd data={SITE_JSON_LD} />
      <HomeHero stats={stats} />
      <CardGrid
        id="how-it-works"
        title={`Học theo cách của ${CLUB_SHORT_NAME}`}
        items={HOW_IT_WORKS}
        stepNumbers
        compactMobile
      />
      <section aria-labelledby="tracks" className="section-band mt-14 py-12">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="tracks" className="text-xl font-semibold sm:text-2xl">
              Lộ trình học
            </h2>
            <p className="muted mt-2 text-sm sm:text-base">
              {me
                ? 'Chọn một lộ trình để bắt đầu hoặc học tiếp từ nơi bạn đang dừng.'
                : 'Xem nội dung từng lộ trình trước khi học. Đăng nhập bằng GitHub để tham gia và lưu tiến độ.'}
            </p>
          </div>
          {tracks.length > 0 && (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tracks.map((track) => (
                <li key={track.id}>
                  <TrackCard
                    track={track}
                    filters={noFilters}
                    percent={progress.get(track.slug)}
                    starter={isStarterTrack(track, withPrereqs)}
                  />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 text-center text-sm font-medium">
            <Link href="/tracks" className="text-brand hover:underline">
              Xem tất cả lộ trình →
            </Link>
            <span className="muted mx-2" aria-hidden>
              ·
            </span>
            <Link href={CLUB_LINKS.contribute} className="text-brand hover:underline">
              Đóng góp một lộ trình mới
            </Link>
          </p>
        </div>
      </section>
      <CardGrid
        id="club-projects"
        title={`Các dự án khác của ${CLUB_SHORT_NAME}`}
        items={PROJECTS}
        layout="bento"
      />
    </>
  );
}
