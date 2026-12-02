ALTER TABLE "workout_exercises" ALTER COLUMN "weight" DROP NOT NULL;
ALTER TABLE "workout_exercises" ADD COLUMN "is_bodyweight" BOOLEAN NOT NULL DEFAULT false;
-- Old zero weights were program defaults; they cannot reliably establish bodyweight.
UPDATE "workout_exercises" SET "weight" = NULL WHERE "weight" = 0;
