CREATE TABLE "nutrition_targets" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "user_id" TEXT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "goal_type" TEXT NOT NULL CHECK ("goal_type" IN ('cut', 'maintain', 'bulk')),
  "goal_rate_kg_per_week" DOUBLE PRECISION NOT NULL,
  "formula_version" TEXT NOT NULL,
  "activity_multiplier" DOUBLE PRECISION NOT NULL,
  "bmr" DOUBLE PRECISION NOT NULL,
  "tdee" DOUBLE PRECISION NOT NULL,
  "daily_calorie_target" DOUBLE PRECISION NOT NULL,
  "protein_g" DOUBLE PRECISION NOT NULL,
  "carbs_g" DOUBLE PRECISION NOT NULL,
  "fat_g" DOUBLE PRECISION NOT NULL,
  "fiber_g" DOUBLE PRECISION NOT NULL,
  "source" TEXT NOT NULL CHECK ("source" IN ('onboarding', 'adaptive_recalibration', 'manual_override')),
  "inputs" JSONB NOT NULL,
  "details" JSONB NOT NULL,
  "effective_from" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "nutrition_targets_user_id_effective_from_idx" ON "nutrition_targets"("user_id", "effective_from");
CREATE FUNCTION prevent_nutrition_target_update() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Nutrition target snapshots are immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER nutrition_targets_immutable BEFORE UPDATE ON "nutrition_targets"
FOR EACH ROW EXECUTE FUNCTION prevent_nutrition_target_update();
