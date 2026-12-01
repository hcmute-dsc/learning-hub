import { Injectable } from '@nestjs/common';
import type { TrackDownloadsView } from '@hub/shared';
import { DomainError } from '../../common/errors';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import {
  baseName,
  buildBundleZip,
  findDownloadFile,
  storedDownloads,
  toDownloadsView,
  zipFileName,
} from './download-views';

export interface DownloadAnswer {
  fileName: string;
  /** UTF-8 text (served as text/plain); otherwise sent as bytes */
  text: boolean;
  bytes: Uint8Array;
}

/**
 * Track downloads (CONTENT-SPECIFICATION §3.1, learning-hub#170): the files a track offers on
 * its "Cài đặt" tab, from `tracks.downloads` and `track_download_blobs`. Read side only;
 * CatalogWriter writes both on publish. Unknown track, bundle or path: 404.
 */
@Injectable()
export class TrackDownloadsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The bundles of an active track; empty when it has none. */
  async list(slug: string): Promise<TrackDownloadsView> {
    const track = await this.activeTrack(slug);
    return toDownloadsView(track, track.bundles);
  }

  /** The whole bundle as `<track>-<bundle>.zip`, built on each request (at most 10 MB). */
  async zip(slug: string, bundleSlug: string): Promise<DownloadAnswer> {
    const track = await this.activeTrack(slug);
    const bundle = track.bundles.find((b) => b.slug === bundleSlug);
    if (!bundle) throw DomainError.notFound('Download');
    const rows = await this.prisma.trackDownloadBlob.findMany({
      where: { trackId: track.id, sha256: { in: bundle.files.map((f) => f.sha256) } },
      select: { sha256: true, content: true },
    });
    const blobs = new Map(rows.map((r) => [r.sha256, new Uint8Array(r.content)]));
    const bytes = buildBundleZip(track.slug, bundle, blobs);
    if (!bytes) throw DomainError.notFound('Download file');
    return { fileName: zipFileName(track.slug, bundle.slug), text: false, bytes };
  }

  /** One file of a bundle, byte for byte. */
  async file(slug: string, bundleSlug: string, path: string): Promise<DownloadAnswer> {
    const track = await this.activeTrack(slug);
    const file = findDownloadFile(track.bundles, bundleSlug, path);
    if (!file) throw DomainError.notFound('Download file');
    const blob = await this.prisma.trackDownloadBlob.findUnique({
      where: { trackId_sha256: { trackId: track.id, sha256: file.sha256 } },
      select: { content: true },
    });
    if (!blob) throw DomainError.notFound('Download file');
    return { fileName: baseName(file.path), text: file.text, bytes: new Uint8Array(blob.content) };
  }

  private async activeTrack(slug: string) {
    const track = await this.prisma.track.findUnique({
      where: { slug },
      select: { id: true, slug: true, title: true, status: true, downloads: true },
    });
    if (!track || track.status !== 'active') throw DomainError.notFound('Track');
    const { id, title, downloads } = track;
    return { id, slug: track.slug, title, bundles: storedDownloads(downloads) };
  }
}
