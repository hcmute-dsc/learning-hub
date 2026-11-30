-- "Ôn tập 5 phút" (learning-hub#141): spaced-review cards per member and the on/off setting.
-- DATABASE.md §3.15c. Cards are created lazily when the member opens the review; rows are
-- personal practice and never counted on the leaderboard.

-- CreateTable
CREATE TABLE "review_cards" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "source_kind" TEXT NOT NULL,
    "source_id" UUID NOT NULL,
    "source_key" TEXT NOT NULL,
    "step" SMALLINT NOT NULL DEFAULT 0,
    "due_on" DATE NOT NULL,
    "last_result" TEXT,
    "last_reviewed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_cards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_settings" (
    "user_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "review_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "review_cards_user_id_source_kind_source_id_source_key_key" ON "review_cards"("user_id", "source_kind", "source_id", "source_key");

-- CreateIndex
CREATE INDEX "review_cards_user_id_due_on_idx" ON "review_cards"("user_id", "due_on");

-- AddForeignKey
ALTER TABLE "review_cards" ADD CONSTRAINT "review_cards_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_settings" ADD CONSTRAINT "review_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enum-like columns are text + CHECK (DATABASE.md §2). step indexes the schedule 1, 3, 7, 21 days.
ALTER TABLE "review_cards"
  ADD CONSTRAINT "review_cards_source_kind_chk" CHECK ("source_kind" IN ('glossary', 'quiz')),
  ADD CONSTRAINT "review_cards_step_chk" CHECK ("step" BETWEEN 0 AND 3),
  ADD CONSTRAINT "review_cards_last_result_chk" CHECK ("last_result" IS NULL OR "last_result" IN ('correct', 'wrong')),
  ADD CONSTRAINT "review_cards_source_key_chk" CHECK (length("source_key") BETWEEN 1 AND 200);
