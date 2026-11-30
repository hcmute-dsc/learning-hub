-- learning-hub#142: a member who completed a project gives advice on another member's
-- submission of the same exercise while it waits for a mentor. Advice only: it never
-- changes the submission. One per (submission, reviewer). DATABASE §3.16h.

-- CreateTable
CREATE TABLE "peer_reviews" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "notes" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "peer_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "peer_reviews_submission_id_reviewer_id_key" ON "peer_reviews"("submission_id", "reviewer_id");

-- CreateIndex
CREATE INDEX "peer_reviews_reviewer_id_created_at_idx" ON "peer_reviews"("reviewer_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "peer_reviews" ADD CONSTRAINT "peer_reviews_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "peer_reviews" ADD CONSTRAINT "peer_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- [{ criterion, note }] per rubric line; the overall comment 1–2000 characters (the API checks too).
ALTER TABLE "peer_reviews" ADD CONSTRAINT "peer_reviews_notes_array_chk"
    CHECK (jsonb_typeof("notes") = 'array');
ALTER TABLE "peer_reviews" ADD CONSTRAINT "peer_reviews_summary_len_chk"
    CHECK (char_length("summary") BETWEEN 1 AND 2000);

-- New bell type: someone gave advice on your submission. The full list, so branches
-- merged in any order keep every type.
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_chk";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_chk"
    CHECK ("type" IN ('review_completed', 'review_requested', 'track_published',
                      'review_message', 'review_thanks', 'content_report',
                      'mentor_assignment', 'study_reminder', 'qa_reply', 'peer_review'));
