import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/learn/Breadcrumbs';
import { DownloadFileViewer } from '@/components/track/DownloadFileViewer';
import {
  bundleHref,
  downloadFilePath,
  downloadFileUrl,
  findDownloadFile,
  formatBytes,
  joinPathParam,
} from '@/components/track/downloads';
import { TRACK_DOC_LABEL } from '@/components/track/track-docs';
import { apiTextOrNotFound } from '@/lib/api';
import { loadTrack, loadTrackDownloads } from '@/lib/track';

type Params = { params: Promise<{ slug: string; bundle: string; path: string[] }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { path } = await params;
  // Behind sign-in, so search engines never index it.
  return { title: joinPathParam(path), robots: { index: false } };
}

/**
 * One file of a track's downloads (learning-hub#170): /tracks/:slug/downloads/:bundle/<path>.
 * Lessons link here instead of to the content repo, so members can read and copy a setup
 * file without Git. Members only: the API answers 401 to visitors, which signs them in.
 */
export default async function DownloadFilePage({ params }: Params) {
  const { slug, bundle, path: segments } = await params;
  const path = joinPathParam(segments);
  const [track, downloads] = await Promise.all([loadTrack(slug), loadTrackDownloads(slug)]);
  const found = findDownloadFile(downloads, bundle, path);
  if (!found) notFound();
  const text = found.file.text
    ? await apiTextOrNotFound(downloadFilePath(slug, bundle, path))
    : null;

  return (
    <article className="space-y-6">
      <header>
        <Breadcrumbs
          items={[
            { label: 'Lộ trình', href: '/tracks' },
            { label: track.title, href: `/tracks/${track.slug}` },
            { label: TRACK_DOC_LABEL.setup, href: bundleHref(track.slug, bundle) },
            { label: path },
          ]}
        />
        <h1 className="mt-3 break-all font-mono text-2xl font-bold sm:text-3xl">{path}</h1>
        <p className="muted mt-2">Trong gói “{found.bundle.title}”.</p>
      </header>

      <DownloadFileViewer
        path={path}
        sizeLabel={formatBytes(found.file.size)}
        text={text}
        downloadUrl={downloadFileUrl(slug, bundle, path, { download: true })}
      />

      <Link
        href={bundleHref(track.slug, bundle)}
        className="inline-block text-sm font-medium text-brand-600 hover:underline"
      >
        ← Về {TRACK_DOC_LABEL.setup}
      </Link>
    </article>
  );
}
