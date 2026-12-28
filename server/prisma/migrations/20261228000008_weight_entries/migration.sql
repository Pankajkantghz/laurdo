CREATE TABLE "weight_entries" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "date" DATE NOT NULL,
  "weight_kg" DOUBLE PRECISION NOT NULL,
  "photo" BYTEA,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "weight_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "weight_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "weight_entries_weight_range" CHECK ("weight_kg" >= 20 AND "weight_kg" <= 400)
);
CREATE UNIQUE INDEX "weight_entries_user_id_date_key" ON "weight_entries"("user_id", "date");
