ALTER TABLE "users"
ADD COLUMN "target_weight_kg" DOUBLE PRECISION,
ADD COLUMN "goal_start_weight_kg" DOUBLE PRECISION,
ADD COLUMN "weight_goal_date" DATE;
ALTER TABLE "users" ADD CONSTRAINT "users_target_weight_kg_range" CHECK ("target_weight_kg" BETWEEN 20 AND 400);
