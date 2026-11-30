-- Đợt học (learning-hub#134, DATABASE.md §3.10b): an admin opens a cohort of one track with
-- weekly milestones (a chapter + a due date). Members join by the invitation link
-- /tracks/<slug>?cohort=<code>; `enrollments.cohort` keeps the cohort CODE, so the
-- progress report (/admin/reports) still groups by it.

-- CreateTable
CREATE TABLE "cohorts" (
    "id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "cohorts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cohort_milestones" (
    "id" UUID NOT NULL,
    "cohort_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "module_id" UUID NOT NULL,
    "due_on" DATE NOT NULL,

    CONSTRAINT "cohort_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cohorts_code_key" ON "cohorts"("code");

-- CreateIndex
CREATE INDEX "cohorts_track_id_idx" ON "cohorts"("track_id");

-- CreateIndex
CREATE UNIQUE INDEX "cohort_milestones_cohort_id_position_key" ON "cohort_milestones"("cohort_id", "position");

-- AddForeignKey
ALTER TABLE "cohorts" ADD CONSTRAINT "cohorts_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cohorts" ADD CONSTRAINT "cohorts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cohort_milestones" ADD CONSTRAINT "cohort_milestones_cohort_id_fkey" FOREIGN KEY ("cohort_id") REFERENCES "cohorts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cohort_milestones" ADD CONSTRAINT "cohort_milestones_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "modules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The code goes in a link and in enrollments.cohort (max 40 there too): same shape as a slug.
ALTER TABLE "cohorts"
  ADD CONSTRAINT "cohorts_code_chk" CHECK ("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("code") <= 40),
  ADD CONSTRAINT "cohorts_dates_chk" CHECK ("ends_on" >= "starts_on");
