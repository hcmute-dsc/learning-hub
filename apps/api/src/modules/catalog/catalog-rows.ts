import type { DownloadBundle, LessonNode, TrackNode } from '@hub/content';
import { Prisma } from '@prisma/client';

/**
 * Pure mappers between the parsed content tree and catalog rows, used by CatalogWriter
 * (CONTRIBUTING rule 3: rules without a database, unit-tested in catalog-rows.spec.ts).
 */

/** The columns CatalogWriter writes for one track (without the content version id). */
export function trackRowData(t: TrackNode) {
  return {
    slug: t.slug,
    title: t.title,
    summary: t.summary,
    level: t.level,
    language: t.language,
    estHours: t.estHours,
    position: t.position,
    tags: t.tags,
    // "Bạn sẽ học được gì" on the track page (learning-hub#167)
    outcomes: t.outcomes,
    // "Người đóng góp" on the guest track page (learning-hub#337)
    maintainers: t.maintainers,
    starterRepo: t.starterRepo,
    setupMd: t.setupMd,
    resourcesMd: t.resourcesMd,
    // JSON null would be a JSON value; DbNull is SQL NULL ("no glossary").
    glossary:
      t.glossary === null ? Prisma.DbNull : (t.glossary as unknown as Prisma.InputJsonValue),
    // "Cài đặt" downloads (learning-hub#170): the list only; the bytes go to track_download_blobs
    downloads:
      t.downloads === null
        ? Prisma.DbNull
        : (downloadsManifest(t.downloads) as unknown as Prisma.InputJsonValue),
    status: t.status,
    sourcePath: t.sourcePath,
    contentHash: t.hash,
  };
}

/** Never equal to a real hash (sha256 hex), so the track is planned as changed. */
export const STALE_HASH = 'stale';

/**
 * The hash a track row is compared with when planning a sync. `outcomes` is required in
 * every track.yaml (CONTENT-SPECIFICATION §3.1) and has always been part of the hash, but
 * it was only stored from learning-hub#167 on. A row with no outcomes was therefore written
 * before that, with an up-to-date hash: report it as changed, so the next sync and publish
 * fill the column instead of skipping the track as unchanged.
 * `maintainers` (learning-hub#337) is required too (min 1), so an empty column means the
 * same thing: the row predates it.
 */
export function trackSnapshotHash(row: {
  contentHash: string;
  outcomes: string[];
  maintainers: string[];
}): string {
  return row.outcomes.length === 0 || row.maintainers.length === 0 ? STALE_HASH : row.contentHash;
}

/** The columns CatalogWriter writes for one lesson (without its module and content version). */
export function lessonRowData(l: LessonNode) {
  return {
    slug: l.slug,
    title: l.title,
    // under the title in the track outline and on the lesson page (learning-hub#171)
    summary: l.summary,
    bodyMd: l.bodyMd,
    estMinutes: l.estMinutes,
    terms: l.terms,
    position: l.position,
    status: 'active',
    sourcePath: l.sourcePath,
    contentHash: l.hash,
  };
}

/** `tracks.downloads`: bundles and files without the bytes (read by download-views.ts). */
export function downloadsManifest(bundles: DownloadBundle[]) {
  return bundles.map((b) => ({
    slug: b.slug,
    title: b.title,
    files: b.files.map(({ path, size, sha256, text }) => ({ path, size, sha256, text })),
  }));
}

/**
 * `track_download_blobs` rows of a track: one per sha256, so a file listed in two bundles
 * (or twice) is stored once.
 */
export function downloadBlobRows(trackId: string, bundles: DownloadBundle[]) {
  const blobs = new Map<string, Uint8Array>();
  for (const bundle of bundles) for (const f of bundle.files) blobs.set(f.sha256, f.bytes);
  return [...blobs].map(([sha256, bytes]) => ({
    trackId,
    sha256,
    sizeBytes: bytes.length,
    content: Buffer.from(bytes),
  }));
}
