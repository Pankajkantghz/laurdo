-- Keep original run records for API compatibility; their UUID links the workout copy.
-- Existing run records may exceed the newer workout form's 24-hour limit.
ALTER TABLE "workouts" DROP CONSTRAINT "workouts_duration_seconds_check";
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_duration_seconds_check" CHECK ("duration_seconds" IS NULL OR "duration_seconds" > 0);
INSERT INTO "workouts" ("id", "user_id", "title", "scheduled_at", "status", "activity_type", "distance_km", "duration_seconds", "comments", "created_at", "updated_at")
SELECT "id", "user_id", 'Running', "ran_at",
  CASE WHEN ("ran_at" AT TIME ZONE 'UTC')::date > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date THEN 'PENDING'::"WorkoutStatus" ELSE 'COMPLETED'::"WorkoutStatus" END,
  'RUN'::"ActivityType", "distance_km"::double precision, "duration_seconds",
  CASE WHEN "calories_burned" IS NOT NULL THEN 'Calories burned: ' || "calories_burned"::text || ' kcal' ELSE NULL END,
  "ran_at", CURRENT_TIMESTAMP
FROM "runs"
ON CONFLICT ("id") DO NOTHING;
