CREATE TYPE "WorkoutMeasurementType" AS ENUM ('REPS', 'TIME');

ALTER TABLE "workout_exercises"
ADD COLUMN "measurement_type" "WorkoutMeasurementType" NOT NULL DEFAULT 'REPS';
