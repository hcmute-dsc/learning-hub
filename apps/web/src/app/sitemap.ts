import type { MetadataRoute } from 'next';
import type { Paginated, TrackSummary } from '@hub/shared';
import { TRACK_DOC_PAGES } from '@hub/shared';
import { api } from '@/lib/api';
import { SITE_URL } from '@/lib/seo';
import { loadTrack } from '@/lib/track';

// Built per request from the live catalog: the Docker build has no API to read.
export const dynamic = 'force-dynamic';

/**
 * /sitemap.xml (learning-hub#165): the public pages only. The front page, the catalog,
 * the learning map (learning-hub#187), the contribution guide, and each track with its "Cài đặt", "Tài liệu thêm" and
 * "Từ vựng" pages when it has them. If the API is down, the fixed pages are still listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/tracks`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/roadmap`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/contribute`, changeFrequency: 'monthly', priority: 0.4 },
  ];
  try {
    const { data: tracks } = await api<Paginated<TrackSummary>>('/tracks?pageSize=100');
    const details = await Promise.all(tracks.map((t) => loadTrack(t.slug)));
    for (const track of details) {
      const base = `${SITE_URL}/tracks/${track.slug}`;
      entries.push({ url: base, changeFrequency: 'weekly', priority: 0.8 });
      for (const page of TRACK_DOC_PAGES) {
        if (track.docs[page]) entries.push({ url: `${base}/${page}`, priority: 0.5 });
      }
      if (track.hasGlossary) entries.push({ url: `${base}/glossary`, priority: 0.5 });
    }
  } catch {
    // keep the fixed entries
  }
  return entries;
}
