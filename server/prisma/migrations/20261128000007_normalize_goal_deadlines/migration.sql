-- Older calendar-month goals could extend past the 90-day maximum.
UPDATE "users"
SET "weight_goal_date" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date + 90
WHERE "target_weight_kg" IS NOT NULL
  AND "weight_goal_date" > (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date + 90;
