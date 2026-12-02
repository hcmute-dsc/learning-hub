import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import Link from 'next/link';
import type { Paginated, TrackProgress, TrackSummary } from '@hub/shared';
import { parseFilters, progressBySlug } from '@/components/catalog/catalog';
import { TrackCard } from '@/components/catalog/TrackCard';
import { CardGrid, type CardItem } from '@/components/home/CardGrid';
import { HomeHero } from '@/components/home/HomeHero';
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
 * The newest tracks from the public catalog. The front page must still open when the API
 * is down, so a failure shows the link to the catalog instead of an error page.
 */
async function loadHomeTracks(): Promise<TrackSummary[]> {
  try {
    return (await api<Paginated<TrackSummary>>(`/tracks?pageSize=${HOME_TRACKS}`)).data;
  } catch {
    return [];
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
    icon: '📖',
    title: '1. Học',
    description: 'Bài ngắn, có mục tiêu rõ ràng, đọc tốt trên điện thoại.',
  },
  {
    icon: '🛠️',
    title: '2. Làm',
    description: 'Quiz, bài tự kiểm tra, hoặc bài code nộp bằng pull request trên GitHub của bạn.',
  },
  {
    icon: '🤝',
    title: '3. Nhận góp ý',
    description: 'Chấm tự động và nhận xét từ anh chị mentor trong CLB.',
  },
];

const PROJECTS: CardItem[] = CLUB_PROJECTS.map((p) => ({
  icon: p.icon,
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
  const [tracks, enrollments] = await Promise.all([
    loadHomeTracks(),
    me?.status === 'active' ? loadHomeEnrollments() : Promise.resolve([]),
  ]);
  const progress = progressBySlug(enrollments);
  const noFilters = parseFilters({});
  return (
    <>
      <JsonLd data={SITE_JSON_LD} />
      <HomeHero />
      <CardGrid
        id="how-it-works"
        title={`Học theo cách của ${CLUB_SHORT_NAME}`}
        items={HOW_IT_WORKS}
      />
      <section aria-labelledby="tracks" className="mt-14">
        <h2 id="tracks" className="text-center text-2xl font-bold">
          Lộ trình
        </h2>
        <p className="muted mx-auto mt-2 max-w-2xl text-center">
          {me
            ? 'Chọn một lộ trình để bắt đầu hoặc học tiếp từ nơi bạn đang dừng.'
            : 'Xem nội dung từng lộ trình trước khi học. Đăng nhập bằng GitHub để tham gia và lưu tiến độ.'}
        </p>
        {tracks.length > 0 && (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tracks.map((track, index) => (
              <li
                key={track.id}
                className="motion-fade-up"
                style={{ '--i': index } as CSSProperties}
              >
                <TrackCard track={track} filters={noFilters} percent={progress.get(track.slug)} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6 text-center">
          <Link href="/tracks" className="font-medium text-brand-600 hover:underline">
            Xem tất cả lộ trình →
          </Link>
          <span className="muted mx-2" aria-hidden>
            ·
          </span>
          <Link href={CLUB_LINKS.contribute} className="font-medium text-brand-600 hover:underline">
            Đóng góp một lộ trình mới
          </Link>
        </p>
      </section>
      <CardGrid
        id="club-projects"
        title={`Các dự án khác của ${CLUB_SHORT_NAME}`}
        items={PROJECTS}
      />
    </>
  );
}
