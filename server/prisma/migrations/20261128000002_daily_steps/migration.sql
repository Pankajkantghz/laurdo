ALTER TABLE "users" ADD COLUMN "daily_step_goal" INTEGER;
ALTER TABLE "daily_logs" ADD COLUMN "steps" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "users" ADD CONSTRAINT "users_daily_step_goal_range" CHECK ("daily_step_goal" BETWEEN 1 AND 200000);
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_steps_range" CHECK ("steps" BETWEEN 0 AND 200000);
