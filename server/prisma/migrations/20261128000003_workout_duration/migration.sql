ALTER TABLE "workouts" ADD COLUMN "duration_seconds" INTEGER;
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_duration_seconds_check" CHECK ("duration_seconds" IS NULL OR "duration_seconds" BETWEEN 1 AND 86400);
