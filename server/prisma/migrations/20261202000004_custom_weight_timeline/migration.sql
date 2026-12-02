ALTER TABLE "users" ADD COLUMN "goal_duration_days" INTEGER NOT NULL DEFAULT 90;
ALTER TABLE "users" ADD COLUMN "goal_started_at" DATE;
UPDATE "users" SET "goal_started_at" = "weight_goal_date" - 90 WHERE "weight_goal_date" IS NOT NULL;
