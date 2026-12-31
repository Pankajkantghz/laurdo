CREATE INDEX "branded_foods_name_brand_trgm_idx" ON "branded_foods"
USING GIN (lower("name" || ' ' || coalesce("brand", '')) gin_trgm_ops);
