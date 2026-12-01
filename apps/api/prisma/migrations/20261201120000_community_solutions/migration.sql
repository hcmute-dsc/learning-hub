-- learning-hub#40 "Lời giải cộng đồng": a member shares one of their submissions so members
-- who completed the same exercise can read it. NULL = not shared (the default); turning
-- sharing off sets it back to NULL, so the submission leaves the list at once.
-- DATABASE §3 submissions, §3.16m.
ALTER TABLE "submissions" ADD COLUMN "shared_at" TIMESTAMPTZ;

-- Only a PR, a commit or a project link has something to read. Quiz answers would give the
-- quiz away; a self-check has nothing in it.
ALTER TABLE "submissions"
  ADD CONSTRAINT "submissions_shared_source_chk"
  CHECK ("shared_at" IS NULL OR "source_type" IN ('github_pr', 'github_commit', 'link'));

-- The exercise page lists the shared submissions of one exercise, newest first. Few
-- submissions are shared, so only those are indexed.
CREATE INDEX "submissions_shared_idx"
  ON "submissions" ("exercise_id", "submitted_at" DESC)
  WHERE "shared_at" IS NOT NULL;
