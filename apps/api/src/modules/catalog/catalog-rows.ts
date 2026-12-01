import type { TrackNode } from '@hub/content';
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
    starterRepo: t.starterRepo,
    setupMd: t.setupMd,
    resourcesMd: t.resourcesMd,
    // JSON null would be a JSON value; DbNull is SQL NULL ("no glossary").
    glossary:
      t.glossary === null ? Prisma.DbNull : (t.glossary as unknown as Prisma.InputJsonValue),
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
 */
export function trackSnapshotHash(row: { contentHash: string; outcomes: string[] }): string {
  return row.outcomes.length === 0 ? STALE_HASH : row.contentHash;
}
