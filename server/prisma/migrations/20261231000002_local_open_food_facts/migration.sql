-- Keep Open Food Facts data separate from the USDA and curated catalog.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TABLE open_food_facts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT,
  barcode TEXT NOT NULL,
  source TEXT NOT NULL,
  basis_unit TEXT NOT NULL,
  nutrients JSONB NOT NULL,
  portions JSONB NOT NULL
);
CREATE INDEX open_food_facts_search_idx ON open_food_facts
USING GIN (to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || barcode));
CREATE INDEX open_food_facts_trgm_idx ON open_food_facts
USING GIN (lower(name || ' ' || coalesce(brand, '')) gin_trgm_ops);
CREATE INDEX open_food_facts_barcode_idx ON open_food_facts (barcode);

-- Repair earlier USDA imports that stored the serving amount under "basis".
UPDATE branded_foods
SET portions = jsonb_build_array(
  ((portions->0) - 'basis') || jsonb_build_object(
    CASE WHEN basis_unit = 'g' THEN 'grams' ELSE 'ml' END,
    portions->0->'basis'
  )
)
WHERE source LIKE 'USDA Branded Foods%' AND basis_unit IN ('g', 'ml')
  AND jsonb_typeof(portions->0->'basis') = 'number';
