-- Track contributors (learning-hub#337, CONTENT-SPECIFICATION §3.1).
-- tracks.maintainers: the `maintainers:` list of track.yaml, in file order, shown as
--   "Người đóng góp" on the guest track page. Written by CatalogWriter on publish like every
--   other catalog column. Rows written before this column existed stay empty until the next
--   sync and publish: trackSnapshotHash reports such a track as changed (catalog-rows.ts).

-- AlterTable
ALTER TABLE "tracks" ADD COLUMN     "maintainers" TEXT[] DEFAULT ARRAY[]::TEXT[];
