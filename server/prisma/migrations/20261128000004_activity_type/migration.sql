CREATE TYPE "ActivityType" AS ENUM ('GYM', 'RUN', 'CYCLING', 'WALK', 'OTHER');
ALTER TABLE "workouts" ADD COLUMN "activity_type" "ActivityType" NOT NULL DEFAULT 'GYM', ADD COLUMN "distance_km" DOUBLE PRECISION;
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_distance_check" CHECK ("distance_km" IS NULL OR "distance_km" > 0 AND "distance_km" <= 9999.99);
