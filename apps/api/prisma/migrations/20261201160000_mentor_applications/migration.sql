-- learning-hub#143: a member who completed a track asks to mentor it ("Đăng ký làm mentor");
-- an admin approves (mentor role + track_mentors row) or rejects on /admin/mentors. Rows are
-- kept as history. A new mentor can start as "Mentor tập sự" with a guide mentor.
-- DATABASE §3.16n.

-- CreateTable
CREATE TABLE "mentor_applications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "motivation" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ,
    "decision_note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mentor_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mentor_applications_status_created_at_idx" ON "mentor_applications"("status", "created_at");

-- CreateIndex
CREATE INDEX "mentor_applications_user_id_idx" ON "mentor_applications"("user_id");

-- AddForeignKey
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Status values; texts up to 500 characters (the API checks too); a decided row has a date.
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_status_chk"
    CHECK ("status" IN ('pending', 'approved', 'rejected'));
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_motivation_len_chk"
    CHECK ("motivation" IS NULL OR char_length("motivation") <= 500);
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_note_len_chk"
    CHECK ("decision_note" IS NULL OR char_length("decision_note") <= 500);
ALTER TABLE "mentor_applications" ADD CONSTRAINT "mentor_applications_decided_chk"
    CHECK (("status" = 'pending') = ("decided_at" IS NULL));

-- One open application per member and track; a double click or two tabs get a conflict.
CREATE UNIQUE INDEX "mentor_applications_one_pending_uq" ON "mentor_applications" ("user_id", "track_id")
    WHERE "status" = 'pending';

-- "Mentor tập sự": true from approval until an admin ends it on /admin/mentors; the guide is
-- a mentor of the same track. Existing rows are full mentors.
ALTER TABLE "track_mentors" ADD COLUMN "trainee" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "track_mentors" ADD COLUMN "guide_mentor_id" UUID;

-- AddForeignKey
ALTER TABLE "track_mentors" ADD CONSTRAINT "track_mentors_guide_mentor_id_fkey" FOREIGN KEY ("guide_mentor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- New bell type: an admin decided on your application. The full list, so branches merged
-- in any order keep every type.
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_chk";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_chk"
    CHECK ("type" IN ('review_completed', 'review_requested', 'track_published',
                      'review_message', 'review_thanks', 'content_report',
                      'mentor_assignment', 'study_reminder', 'qa_reply', 'peer_review',
                      'mentor_application'));
