DROP INDEX "diet_plans_user_id_key";
CREATE INDEX "diet_plans_user_id_updated_at_idx" ON "diet_plans"("user_id", "updated_at");
