-- A project name for each showcase entry (learning-hub#140, DATABASE.md). Every capstone of a
-- track has the same exercise title, so the showcase cards need the member's own name for the
-- project. Rows published before this get '' and the API falls back to the exercise title.

-- AlterTable
ALTER TABLE "showcase_entries" ADD COLUMN "title" TEXT NOT NULL DEFAULT '';
ALTER TABLE "showcase_entries" ALTER COLUMN "title" DROP DEFAULT;

ALTER TABLE "showcase_entries"
    ADD CONSTRAINT "showcase_entries_title_len_chk" CHECK (char_length("title") <= 80);
