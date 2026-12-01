-- learning-hub#153: mark a weekly club digest as sent as soon as Discord accepts it.
-- Before this, a row whose message id failed to save looked like a dead request and was
-- freed after 10 minutes, so the same week could be posted twice. Now the lease only frees
-- rows without sent_at. DATABASE §3.16b.
ALTER TABLE "club_digest_posts" ADD COLUMN "sent_at" TIMESTAMPTZ;

-- Rows already posted were accepted by Discord when their message id was saved.
UPDATE "club_digest_posts" SET "sent_at" = "posted_at" WHERE "discord_message_id" IS NOT NULL;

-- A saved message id means Discord accepted the post.
ALTER TABLE "club_digest_posts"
  ADD CONSTRAINT "club_digest_posts_sent_check"
  CHECK ("discord_message_id" IS NULL OR "sent_at" IS NOT NULL);
