-- Capstone project per track and the showcase (learning-hub#140, DATABASE.md).
-- A track marks one `project` exercise as its capstone (CONTENT-SPECIFICATION §3.4). Once a
-- member's capstone submission is approved, they may publish it on /showcase and take it
-- down at any time (taking it down deletes the row).

-- AlterTable
ALTER TABLE "exercises" ADD COLUMN "capstone" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "showcase_entries" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "repo_url" TEXT NOT NULL,
    "demo_url" TEXT,
    "published_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "showcase_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "showcase_entries_user_id_exercise_id_key" ON "showcase_entries"("user_id", "exercise_id");

-- CreateIndex
CREATE INDEX "showcase_entries_track_id_published_at_idx" ON "showcase_entries"("track_id", "published_at" DESC);

-- CreateIndex
CREATE INDEX "showcase_entries_published_at_idx" ON "showcase_entries"("published_at" DESC);

-- AddForeignKey
ALTER TABLE "showcase_entries" ADD CONSTRAINT "showcase_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "showcase_entries" ADD CONSTRAINT "showcase_entries_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "showcase_entries" ADD CONSTRAINT "showcase_entries_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Every member sees these links: https only, so no javascript: or data: links (SECURITY §3).
ALTER TABLE "showcase_entries"
    ADD CONSTRAINT "showcase_entries_description_len_chk"
        CHECK (char_length("description") BETWEEN 1 AND 500),
    ADD CONSTRAINT "showcase_entries_repo_url_chk"
        CHECK ("repo_url" LIKE 'https://%' AND char_length("repo_url") <= 500),
    ADD CONSTRAINT "showcase_entries_demo_url_chk"
        CHECK ("demo_url" IS NULL OR ("demo_url" LIKE 'https://%' AND char_length("demo_url") <= 500));
