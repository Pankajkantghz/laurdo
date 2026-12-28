CREATE TABLE "diet_plans" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "meals" JSONB NOT NULL,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "diet_plans_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "diet_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "diet_plans_user_id_key" ON "diet_plans"("user_id");
