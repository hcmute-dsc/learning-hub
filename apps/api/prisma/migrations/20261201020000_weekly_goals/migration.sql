-- Weekly goal and "nghỉ phép" weeks (learning-hub#135, PRD F12). DATABASE.md §3.16h.
-- Weeks are Vietnam weeks, named by their Monday.

-- CreateTable
CREATE TABLE "weekly_goals" (
    "user_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "target" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "weekly_goals_pkey" PRIMARY KEY ("user_id","week_start")
);

-- CreateTable
CREATE TABLE "vacation_weeks" (
    "user_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vacation_weeks_pkey" PRIMARY KEY ("user_id","week_start")
);

-- AddForeignKey
ALTER TABLE "weekly_goals" ADD CONSTRAINT "weekly_goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vacation_weeks" ADD CONSTRAINT "vacation_weeks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Same range as WEEKLY_GOAL_MIN/MAX in packages/shared.
ALTER TABLE "weekly_goals"
  ADD CONSTRAINT "weekly_goals_target_chk" CHECK ("target" BETWEEN 1 AND 20);

-- A week is always named by its Monday.
ALTER TABLE "weekly_goals"
  ADD CONSTRAINT "weekly_goals_monday_chk" CHECK (EXTRACT(ISODOW FROM "week_start") = 1);
ALTER TABLE "vacation_weeks"
  ADD CONSTRAINT "vacation_weeks_monday_chk" CHECK (EXTRACT(ISODOW FROM "week_start") = 1);

-- One vacation pass per calendar month (the month of the Monday): two clicks at once
-- get a conflict instead of two passes.
CREATE UNIQUE INDEX "vacation_weeks_one_per_month_uq"
  ON "vacation_weeks" ("user_id", (date_trunc('month', "week_start"::timestamp)));
