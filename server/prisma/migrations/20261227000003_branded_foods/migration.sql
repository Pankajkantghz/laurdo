ALTER TABLE "nutrition_meals" ADD COLUMN "missing_nutrients" JSONB;
CREATE TABLE "branded_foods" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "brand" TEXT,
  "barcode" TEXT,
  "source" TEXT NOT NULL,
  "nutrients" JSONB NOT NULL,
  "portions" JSONB NOT NULL,
  CONSTRAINT "branded_foods_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "branded_foods_search_idx" ON "branded_foods"
USING GIN (to_tsvector('simple', "name" || ' ' || coalesce("brand", '') || ' ' || coalesce("barcode", '')));
