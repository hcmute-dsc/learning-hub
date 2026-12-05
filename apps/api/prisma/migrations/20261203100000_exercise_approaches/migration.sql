-- "Đào sâu" approaches (learning-hub#324, CONTENT-SPECIFICATION §3.12).
-- exercises.approaches: [{ position, slug, title, bodyMd }] from approaches/<slug>.md.
-- An empty array means the exercise has none.
ALTER TABLE "exercises" ADD COLUMN "approaches" JSONB NOT NULL DEFAULT '[]';
