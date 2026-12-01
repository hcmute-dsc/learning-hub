-- Lesson summary (CONTENT-SPECIFICATION §3.3, learning-hub#171).
-- lessons.summary: the optional `summary` of the lesson front matter, one paragraph of at most
--   400 characters with inline Markdown ([text](/path) links and `code`). Shown under the
--   lesson title in the track outline and at the top of the lesson page. NULL when the lesson
--   has none. Written by CatalogWriter on publish. A lesson without summary keeps its content
--   hash, and a lesson that gains one gets a new hash, so no backfill is needed.

-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "summary" TEXT;
