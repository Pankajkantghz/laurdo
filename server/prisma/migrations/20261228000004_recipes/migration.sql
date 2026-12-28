CREATE TABLE "recipes" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "servings" INTEGER NOT NULL,
  "instructions" JSONB NOT NULL,
  "ingredients" JSONB NOT NULL,
  "per_serving" JSONB NOT NULL,
  "request_id" TEXT NOT NULL,
  "request_fingerprint" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "recipes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "recipes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "recipes_user_id_request_id_key" ON "recipes"("user_id", "request_id");
CREATE INDEX "recipes_user_id_created_at_idx" ON "recipes"("user_id", "created_at");
