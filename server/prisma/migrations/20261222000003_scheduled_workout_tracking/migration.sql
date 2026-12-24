ALTER TABLE "workouts"
ADD COLUMN "was_scheduled" BOOLEAN NOT NULL DEFAULT false;

UPDATE "workouts"
SET "was_scheduled" = true
WHERE "status" IN ('PENDING', 'CANCELLED');
