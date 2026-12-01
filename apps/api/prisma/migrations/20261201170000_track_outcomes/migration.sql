-- Track outcomes (CONTENT-SPECIFICATION §3.1, learning-hub#167).
-- tracks.outcomes: the required `outcomes:` list of track.yaml, in file order, shown as
--   "Bạn sẽ học được gì" on the track page. Written by CatalogWriter on publish like every
--   other catalog column. Rows written before this column existed stay empty until the next
--   sync and publish: CatalogWriter.snapshot reports such a track as changed.

-- AlterTable
ALTER TABLE "tracks" ADD COLUMN     "outcomes" TEXT[] DEFAULT ARRAY[]::TEXT[];
