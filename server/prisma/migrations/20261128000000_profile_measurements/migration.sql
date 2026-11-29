ALTER TABLE "users"
ADD COLUMN "age" INTEGER,
ADD COLUMN "nutrition_sex" TEXT,
ADD COLUMN "activity_level" TEXT,
ADD COLUMN "height_cm" DOUBLE PRECISION,
ADD COLUMN "weight_kg" DOUBLE PRECISION;
ALTER TABLE "users" ADD CONSTRAINT "users_height_cm_range" CHECK ("height_cm" BETWEEN 50 AND 260);
ALTER TABLE "users" ADD CONSTRAINT "users_weight_kg_range" CHECK ("weight_kg" BETWEEN 20 AND 400);
ALTER TABLE "users" ADD CONSTRAINT "users_age_range" CHECK ("age" BETWEEN 1 AND 120);
