-- learning-hub#137: the weekly club digest on Discord, one row per ISO week. An admin posts
-- it from /admin/leaderboard after a preview, and may edit it later. DATABASE §3.19b.
-- discord_message_id is NULL only while the posting request is sending it: the row is
-- written first, so two clicks never post the same week twice.
CREATE TABLE "club_digest_posts" (
    "week_id" TEXT NOT NULL,
    "discord_message_id" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "hidden_user_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
    "posted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "club_digest_posts_pkey" PRIMARY KEY ("week_id"),
    CONSTRAINT "club_digest_posts_week_id_check" CHECK ("week_id" ~ '^[0-9]{4}-W[0-9]{2}$'),
    CONSTRAINT "club_digest_posts_message_id_check" CHECK ("discord_message_id" ~ '^[0-9]{15,21}$'),
    CONSTRAINT "club_digest_posts_note_check" CHECK (char_length("note") <= 500)
);
