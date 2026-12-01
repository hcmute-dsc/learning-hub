-- Track downloads (CONTENT-SPECIFICATION §3.1, learning-hub#170): files of the track that
-- members download from the "Cài đặt" tab instead of cloning the content repo.
-- tracks.downloads: `downloads:` of track.yaml as a JSON array of
--   { slug, title, files: [{ path, size, sha256, text }] }, in file order.
--   NULL means the track has none.
-- track_download_blobs: the exact bytes of those files, one row per (track, sha256), so a
--   file listed in two bundles is stored once. Limits (1 MB per file, 10 MB and 200 files per
--   bundle) are checked by the validator before publish.
-- Both are written by CatalogWriter on publish, like every other catalog column, so they
-- follow the published content version.

-- AlterTable
ALTER TABLE "tracks" ADD COLUMN     "downloads" JSONB;

-- CreateTable
CREATE TABLE "track_download_blobs" (
    "track_id" UUID NOT NULL,
    "sha256" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "content" BYTEA NOT NULL,

    CONSTRAINT "track_download_blobs_pkey" PRIMARY KEY ("track_id","sha256")
);

-- AddForeignKey
ALTER TABLE "track_download_blobs" ADD CONSTRAINT "track_download_blobs_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
