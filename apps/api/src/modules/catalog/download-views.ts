import type { TrackDownloadBundle, TrackDownloadsView } from '@hub/shared';
import { zipSync } from 'fflate';

/**
 * Track downloads (CONTENT-SPECIFICATION §3.1, learning-hub#170): pure mappers from
 * `tracks.downloads` (JSON) and the stored bytes to the API answers. Tested in
 * download-views.spec.ts.
 */

/** One file of `tracks.downloads`, as CatalogWriter stores it. */
export interface StoredDownloadFile {
  path: string;
  size: number;
  sha256: string;
  text: boolean;
}

export interface StoredDownloadBundle {
  slug: string;
  title: string;
  files: StoredDownloadFile[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * `tracks.downloads` as a list. The column is JSON, so a malformed bundle or file is left out
 * instead of breaking the page; null (no downloads) is an empty list.
 */
export function storedDownloads(value: unknown): StoredDownloadBundle[] {
  if (!Array.isArray(value)) return [];
  const bundles: StoredDownloadBundle[] = [];
  for (const raw of value) {
    if (!isRecord(raw) || typeof raw.slug !== 'string' || typeof raw.title !== 'string') continue;
    const files: StoredDownloadFile[] = [];
    for (const f of Array.isArray(raw.files) ? raw.files : []) {
      if (
        isRecord(f) &&
        typeof f.path === 'string' &&
        typeof f.size === 'number' &&
        typeof f.sha256 === 'string'
      ) {
        files.push({ path: f.path, size: f.size, sha256: f.sha256, text: f.text === true });
      }
    }
    bundles.push({ slug: raw.slug, title: raw.title, files });
  }
  return bundles;
}

/** GET /tracks/:slug/downloads: the bundles with their files, without hashes. */
export function toDownloadsView(
  track: { slug: string; title: string },
  bundles: StoredDownloadBundle[],
): TrackDownloadsView {
  return {
    track: { slug: track.slug, title: track.title },
    bundles: bundles.map((b): TrackDownloadBundle => ({
      slug: b.slug,
      title: b.title,
      size: b.files.reduce((sum, f) => sum + f.size, 0),
      files: b.files.map(({ path, size, text }) => ({ path, size, text })),
    })),
  };
}

/**
 * The file a request names, or null. Only exact paths of the stored list match, so `..` or an
 * absolute path in the URL can never reach anything else (SECURITY: path traversal).
 */
export function findDownloadFile(
  bundles: StoredDownloadBundle[],
  bundleSlug: string,
  path: string,
): StoredDownloadFile | null {
  const bundle = bundles.find((b) => b.slug === bundleSlug);
  return bundle?.files.find((f) => f.path === path) ?? null;
}

/** `sql-30-days-setup.zip`: the name members see in their Downloads folder. */
export const zipFileName = (trackSlug: string, bundleSlug: string) =>
  `${trackSlug}-${bundleSlug}.zip`;

/**
 * The zip of a bundle. Files sit under a `<track-slug>/` folder with their paths from the
 * track, so `docker compose up -d` works in that folder after unzipping. Bytes are stored
 * as they are (a UTF-16 CSV stays UTF-16). Returns null when a file's bytes are missing.
 */
export function buildBundleZip(
  trackSlug: string,
  bundle: StoredDownloadBundle,
  blobs: ReadonlyMap<string, Uint8Array>,
): Uint8Array | null {
  const entries: Record<string, Uint8Array> = {};
  for (const file of bundle.files) {
    const bytes = blobs.get(file.sha256);
    if (!bytes) return null;
    entries[`${trackSlug}/${file.path}`] = bytes;
  }
  return zipSync(entries, { level: 6 });
}

/** The value of a Content-Disposition header for a download (RFC 6266, UTF-8 names too). */
export function attachmentHeader(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** `setup/01-schema.sql` → `01-schema.sql` */
export const baseName = (path: string) => path.slice(path.lastIndexOf('/') + 1);
