-- learning-hub#142, part 2: what the submitter and staff do with a peer review.
-- The submitter may mark it helpful (counted on the adviser's profile) or report it once;
-- mentors and admins hide it, show it again, or keep it and close the report. Who did
-- what is in audit_logs, not here. DATABASE §3.16k.

ALTER TABLE "peer_reviews"
    ADD COLUMN "helpful_at" TIMESTAMPTZ,
    ADD COLUMN "reported_at" TIMESTAMPTZ,
    ADD COLUMN "report_reason" TEXT,
    ADD COLUMN "report_closed_at" TIMESTAMPTZ,
    ADD COLUMN "hidden_at" TIMESTAMPTZ;

-- The reason is optional and short (the API checks too). A reason or a closed report
-- without a report would be a bug.
ALTER TABLE "peer_reviews" ADD CONSTRAINT "peer_reviews_report_reason_chk"
    CHECK ("report_reason" IS NULL
           OR ("reported_at" IS NOT NULL AND char_length("report_reason") BETWEEN 1 AND 300));
ALTER TABLE "peer_reviews" ADD CONSTRAINT "peer_reviews_report_closed_chk"
    CHECK ("report_closed_at" IS NULL OR "reported_at" IS NOT NULL);

-- Open reports, for the list on the mentors' review queue (partial: SQL only).
CREATE INDEX "peer_reviews_open_reports_idx" ON "peer_reviews"("reported_at")
    WHERE "reported_at" IS NOT NULL AND "report_closed_at" IS NULL AND "hidden_at" IS NULL;
