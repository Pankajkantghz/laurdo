ALTER TABLE "nutrition_meals"
  ADD COLUMN "food_id" TEXT,
  ADD COLUMN "grams" DECIMAL(8,2),
  ADD COLUMN "micronutrients" JSONB;
