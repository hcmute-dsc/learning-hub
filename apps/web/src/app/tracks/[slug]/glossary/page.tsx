import type { Metadata } from 'next';
import Link from 'next/link';
import { ReportContentButton } from '@/components/content-report/ReportContentButton';
import { Breadcrumbs } from '@/components/learn/Breadcrumbs';
import { editOnGitHubUrl } from '@/components/markdown/content-url';
import { getMe } from '@/lib/api';
import { GlossaryList } from '@/components/track/GlossaryList';
import { TrackTabs } from '@/components/track/TrackTabs';
import { GLOSSARY_LABEL, trackTabs } from '@/components/track/track-docs';
import { publicPageMetadata } from '@/lib/seo';
import { canSeeTrackStats, loadTrack, loadTrackGlossary } from '@/lib/track';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const track = await loadTrack(slug);
  return publicPageMetadata({
    title: `${GLOSSARY_LABEL} · ${track.title}`,
    description: `Từ tiếng Anh của lộ trình ${track.title}: viết đầy đủ là gì, nghĩa đen là gì và dùng để làm gì.`,
    path: `/tracks/${track.slug}/glossary`,
  });
}

/**
 * "Từ vựng" (/tracks/:slug/glossary, learning-hub#106): the English words of the track from
 * its glossary.yaml (CONTENT-SPECIFICATION §3.1c), A–Z with a search box. Each term has an
 * anchor (#init) that lessons link to, and "Học ở bài …" links back to the lessons.
 */
export default async function TrackGlossaryPage({ params }: Params) {
  const { slug } = await params;
  const [track, glossary, canSeeStats, me] = await Promise.all([
    loadTrack(slug),
    loadTrackGlossary(slug),
    canSeeTrackStats(),
    getMe(),
  ]);
  const editUrl = editOnGitHubUrl(glossary.source, me?.roles);

  return (
    <article className="space-y-6 sm:space-y-8">
      <header>
        <Breadcrumbs
          items={[
            { label: 'Lộ trình', href: '/tracks' },
            { label: track.title, href: `/tracks/${track.slug}` },
            { label: GLOSSARY_LABEL },
          ]}
        />
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">{GLOSSARY_LABEL}</h1>
        <p className="muted mt-2 max-w-2xl">
          Chữ tiếng Anh của lộ trình này: viết đầy đủ là gì, nghĩa đen là gì, và dùng để làm gì.
          Hiểu chữ thì nhớ lệnh lâu hơn.
        </p>
        <div className="muted mt-3 flex flex-wrap gap-4 text-sm">
          {editUrl && (
            <a href={editUrl} rel="noopener noreferrer" className="hover:underline">
              ✎ Sửa trên GitHub
            </a>
          )}
          {/* public page (learning-hub#165); reporting needs an account */}
          {me?.status === 'active' && (
            <ReportContentButton
              target={{ kind: 'glossary', track: track.slug }}
              title={GLOSSARY_LABEL}
              trackTitle={track.title}
            />
          )}
        </div>
      </header>

      <TrackTabs tabs={trackTabs(track.slug, { ...track, canSeeStats }, 'glossary')} />

      <div className="max-w-[60rem]">
        <GlossaryList terms={glossary.terms} trackTitle={track.title} />
      </div>

      <Link
        href={`/tracks/${track.slug}`}
        className="inline-block text-sm font-medium text-brand-600 hover:underline"
      >
        ← Về lộ trình {track.title}
      </Link>
    </article>
  );
}
