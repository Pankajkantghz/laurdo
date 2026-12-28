ALTER TABLE "users" ADD COLUMN "measurement_preferences" JSONB;
ALTER TABLE "branded_foods" ADD COLUMN "basis_unit" TEXT NOT NULL DEFAULT 'unknown';
ALTER TABLE "nutrition_meals"
  ALTER COLUMN "calories" TYPE DECIMAL(18,6),
  ALTER COLUMN "protein" TYPE DECIMAL(18,6),
  ALTER COLUMN "carbs" TYPE DECIMAL(18,6),
  ALTER COLUMN "fat" TYPE DECIMAL(18,6),
  ALTER COLUMN "fibre" TYPE DECIMAL(18,6),
  ALTER COLUMN "grams" TYPE DECIMAL(18,6),
  ADD COLUMN "volume_ml" DECIMAL(18,6),
  ADD COLUMN "serving" JSONB,
  ADD COLUMN "nutrition_snapshot" JSONB,
  ADD COLUMN "request_id" TEXT,
  ADD COLUMN "request_fingerprint" TEXT;
CREATE UNIQUE INDEX "nutrition_meals_user_id_request_id_key" ON "nutrition_meals"("user_id", "request_id");
ALTER TABLE "daily_logs"
  ALTER COLUMN "calories" TYPE DECIMAL(18,6),
  ALTER COLUMN "protein" TYPE DECIMAL(18,6),
  ALTER COLUMN "carbs" TYPE DECIMAL(18,6),
  ALTER COLUMN "fat" TYPE DECIMAL(18,6),
  ALTER COLUMN "fibre" TYPE DECIMAL(18,6);
