-- Exact barcode lookup. Full-text and trigram GIN indexes are created by
-- the branded-food and Open Food Facts migrations.
CREATE INDEX IF NOT EXISTS branded_foods_barcode_idx ON branded_foods (barcode)
  WHERE barcode IS NOT NULL;
