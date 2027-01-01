ALTER TYPE "ActivityType" ADD VALUE 'SKATING';

ALTER TABLE "workouts"
ADD COLUMN "activity_variant" TEXT,
ADD COLUMN "estimated_calories" INTEGER;
