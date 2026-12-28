ALTER TABLE "recipes" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'recipe';
CREATE INDEX "recipes_user_id_kind_created_at_idx" ON "recipes"("user_id", "kind", "created_at");
