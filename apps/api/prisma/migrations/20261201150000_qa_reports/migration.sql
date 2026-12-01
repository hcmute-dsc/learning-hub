-- "Hỏi đáp", part 2 (learning-hub#139): members report a question or an answer as
-- inappropriate; mentors and admins hide the post or dismiss the reports. DATABASE.md §3.16j.
-- Exactly one of question_id / answer_id is set. One report per member per post: the two
-- unique keys (NULLs never collide in Postgres, so each key only applies to its own kind).

-- CreateTable
CREATE TABLE "qa_reports" (
    "id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "question_id" UUID,
    "answer_id" UUID,
    "reason" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "qa_reports_status_created_at_idx" ON "qa_reports"("status", "created_at");

-- CreateIndex
CREATE INDEX "qa_reports_question_id_idx" ON "qa_reports"("question_id");

-- CreateIndex
CREATE INDEX "qa_reports_answer_id_idx" ON "qa_reports"("answer_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_reports_reporter_id_question_id_key" ON "qa_reports"("reporter_id", "question_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_reports_reporter_id_answer_id_key" ON "qa_reports"("reporter_id", "answer_id");

-- AddForeignKey
ALTER TABLE "qa_reports" ADD CONSTRAINT "qa_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_reports" ADD CONSTRAINT "qa_reports_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_reports" ADD CONSTRAINT "qa_reports_answer_id_fkey" FOREIGN KEY ("answer_id") REFERENCES "answers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_reports" ADD CONSTRAINT "qa_reports_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "qa_reports"
    ADD CONSTRAINT "qa_reports_one_post_chk"
        CHECK (("question_id" IS NULL) <> ("answer_id" IS NULL)),
    ADD CONSTRAINT "qa_reports_status_chk" CHECK ("status" IN ('open', 'hidden', 'dismissed')),
    ADD CONSTRAINT "qa_reports_reason_len_chk"
        CHECK ("reason" IS NULL OR char_length("reason") BETWEEN 1 AND 300),
    ADD CONSTRAINT "qa_reports_resolved_chk"
        CHECK (("status" = 'open') = ("resolved_at" IS NULL));
