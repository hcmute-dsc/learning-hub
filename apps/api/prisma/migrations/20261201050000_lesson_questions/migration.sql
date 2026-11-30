-- "Hỏi đáp" (learning-hub#139): public questions under each lesson and exercise, and their
-- answers. DATABASE.md §3.16h. Enum-like columns are text + CHECK, like the rest of the schema.

-- CreateTable
CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "target_kind" TEXT NOT NULL,
    "target_id" UUID NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "answers" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "helpful" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "answers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "questions_target_kind_target_id_created_at_idx" ON "questions"("target_kind", "target_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "questions_track_id_status_idx" ON "questions"("track_id", "status");

-- CreateIndex
CREATE INDEX "questions_author_id_created_at_idx" ON "questions"("author_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "answers_question_id_created_at_idx" ON "answers"("question_id", "created_at");

-- CreateIndex
CREATE INDEX "answers_author_id_created_at_idx" ON "answers"("author_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "answers" ADD CONSTRAINT "answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "answers" ADD CONSTRAINT "answers_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "questions"
    ADD CONSTRAINT "questions_target_kind_chk" CHECK ("target_kind" IN ('lesson', 'exercise')),
    ADD CONSTRAINT "questions_status_chk" CHECK ("status" IN ('open', 'resolved', 'hidden')),
    ADD CONSTRAINT "questions_title_len_chk"
        CHECK ("title" IS NULL OR char_length("title") BETWEEN 1 AND 150),
    ADD CONSTRAINT "questions_body_len_chk" CHECK (char_length("body") BETWEEN 1 AND 4000);

ALTER TABLE "answers"
    ADD CONSTRAINT "answers_body_len_chk" CHECK (char_length("body") BETWEEN 1 AND 4000);

-- New bell type: someone else answered the member's question. The list names the bell types
-- of branches in flight too, so they can merge in any order.
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_type_chk";
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_type_chk"
    CHECK ("type" IN ('review_completed', 'review_requested', 'track_published',
                      'review_message', 'review_thanks', 'content_report',
                      'mentor_assignment', 'study_reminder', 'qa_reply', 'peer_review'));
