CREATE TABLE "meal_repeat_operations" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "request_id" TEXT NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "meal_ids" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "meal_repeat_operations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "meal_repeat_operations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "meal_repeat_operations_user_id_request_id_key" ON "meal_repeat_operations"("user_id", "request_id");
