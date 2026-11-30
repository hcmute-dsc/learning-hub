-- Study reminders (learning-hub#136): a member with an unfinished track and no learning
-- for 5 days gets a bell. DATABASE §3.16d.

-- Members can turn reminders off in /settings; on by default.
ALTER TABLE "users" ADD COLUMN "study_reminders" BOOLEAN NOT NULL DEFAULT true;

-- One row per reminder sent. The daily job reads it for "1 per track per 7 days" and
-- "stop after 3 in a row". The unique (user_id, day) is the job's claim: two API
-- processes, or a restart on the same day, never remind a member twice.
CREATE TABLE "study_reminders" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "sent_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "study_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "study_reminders_user_id_day_key" ON "study_reminders"("user_id", "day");

-- CreateIndex
CREATE INDEX "study_reminders_user_id_track_id_idx" ON "study_reminders"("user_id", "track_id");

-- AddForeignKey
ALTER TABLE "study_reminders" ADD CONSTRAINT "study_reminders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "study_reminders" ADD CONSTRAINT "study_reminders_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- New bell type. The full list, so branches merged in any order end up with the same CHECK.
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_chk";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_chk"
    CHECK ("type" IN ('review_completed', 'review_requested', 'track_published',
                      'review_message', 'review_thanks', 'content_report',
                      'mentor_assignment', 'study_reminder', 'qa_reply', 'peer_review'));
