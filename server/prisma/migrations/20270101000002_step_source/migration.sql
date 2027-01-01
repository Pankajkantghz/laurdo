ALTER TABLE "daily_logs" ADD COLUMN "steps_source" TEXT;
UPDATE "daily_logs" SET "steps_source" = 'manual' WHERE "steps" > 0;
