# Local food catalog

Food searches, details and meal logs use the local USDA catalog, PostgreSQL branded foods and the separate Open Food Facts table. Live provider search is disabled by default. No API key is needed for the local catalog.

## Import Open Food Facts

1. Download the official [Open Food Facts JSONL export](https://world.openfoodfacts.org/data). The full compressed export was about 13 GB on December 31, 2026. Allow additional database space for imported rows and indexes.
2. Apply migrations to the database used by the server with `cd server && npx prisma migrate deploy`.
3. From the repository root, with `DATABASE_URL` set or configured in `server/.env`, run

```bash
python3 server/scripts/import-open-food-facts.py /path/to/openfoodfacts-products.jsonl.gz \
  --country en:india --country en:united-states --country en:brazil \
  --country en:united-kingdom --country en:germany --country en:france
```

Repeat `--country` for other markets. Omit it to import all countries. Add `--limit 1000` for a small test. The importer streams the file, skips products without calories or a usable barcode, and upserts by barcode in a transaction. It needs `psql` and Python 3. It does not delete existing products. Repeat the import to refresh records.

USDA branded exports can be imported with `python3 server/scripts/import-usda-branded.py /path/to/Branded_Foods.zip`. Each environment needs its own database import.

## Optional live providers

Set `FOOD_LIVE_SEARCH_ENABLED=true` to enable the earlier live search integration. Open Food Facts needs no key. FatSecret needs `FATSECRET_CLIENT_ID` and `FATSECRET_CLIENT_SECRET`. Nutritionix needs `NUTRITIONIX_APP_ID` and `NUTRITIONIX_APP_KEY`. USDA live search needs `FDC_API_KEY`. Keep credentials on the server. Nutritionix currently has no public free tier.

FatSecret and Nutritionix data have licensing restrictions. Their databases are not included in the local importer. Check your agreement before storing their data or enabling live meal logging. Open Food Facts is available under ODbL and requires attribution. Its products are stored in a separate table. See [Open Food Facts data terms](https://world.openfoodfacts.org/data) and [FatSecret storage rules](https://platform.fatsecret.com/docs/guides/storable-data).

## Verify

Search for an imported brand or barcode, open a product, select a quantity and add it to a meal. Check the label and serving basis against the package. Coverage depends on the export. Missing nutrients remain unknown.

Run `npm run build` and `npx vitest run tests/external-foods.test.ts tests/food-catalog.test.ts` in `server`.

## Compressed selected brands

The repository includes `server/data/usda-brands-2026-10-29.jsonl.gz`, a 1.6 MB compressed selection of 24,759 USDA branded records. It retains product IDs, brand, barcode, serving information and supported nutrients. This is a subset of the US-focused USDA export, so Indian and Brazilian brand coverage is limited. It does not contain the Open Food Facts export.

Import it into the target PostgreSQL database after applying migrations:

```bash
python3 server/scripts/import-usda-branded.py server/data/usda-brands-2026-10-29.jsonl.gz
```

The selected import preserves existing full USDA and other provider records. To regenerate a selection from a USDA ZIP, run

```bash
python3 server/scripts/extract-usda-brands.py /path/to/USDA_branded.zip server/data/selected.jsonl.gz
```

Repeat `--brand "Brand name"` to override the default selection. The source is [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets/), which is public domain.

## Search indexing

The PostgreSQL migrations create GIN full-text and trigram indexes for both local catalogs and B-tree indexes for exact barcodes. Apply them with `cd server && npx prisma migrate deploy`. Run `ANALYZE branded_foods; ANALYZE open_food_facts;` after a large import to refresh planner statistics.

Search queries run against both catalogs concurrently. Repeated identical searches are cached in memory for 30 seconds per server process. Barcode lookups use direct equality. The cache expires automatically after imports.
