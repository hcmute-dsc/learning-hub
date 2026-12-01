-- learning-hub#156: the reviewer (or an admin) marks an approved review as praised ("Khen
-- bài này"). The weekly club digest names the work praised in its week by this time,
-- instead of guessing praise from a 90% rubric score (#153). NULL = not praised; taking
-- the praise back sets it to NULL again. DATABASE §3 reviews, §3.16b.
ALTER TABLE "reviews" ADD COLUMN "praised_at" TIMESTAMPTZ;

-- Only an approved review can be praised.
ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_praised_approved_chk"
  CHECK ("praised_at" IS NULL OR "status" = 'approved');

-- The digest reads one week of praise; few reviews are praised, so only those are indexed.
CREATE INDEX "reviews_praised_at_idx" ON "reviews" ("praised_at") WHERE "praised_at" IS NOT NULL;
