#!/usr/bin/env python3
"""Import a USDA FoodData Central branded JSON ZIP into the configured database.

Usage: python3 scripts/import-usda-branded.py /path/to/Branded_Foods.zip
The import replaces the previous branded snapshot in a single transaction.
"""
import csv
import gzip
from contextlib import contextmanager
import io
import json
import math
import os
import re
import subprocess
import sys
import zipfile
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

SOURCE = "USDA Branded Foods"
SERVING_BASIS = {
    "g": "g", "gm": "g", "grm": "g", "gram": "g", "grams": "g",
    "ml": "ml", "mlt": "ml", "milliliter": "ml", "millilitre": "ml",
}
NUTRIENTS = {
    "1008": "calories", "1003": "protein", "1004": "fat", "1005": "carbs",
    "1079": "fibre", "2000": "sugar", "1087": "calcium", "1089": "iron",
    "1090": "magnesium", "1092": "potassium", "1093": "sodium", "1095": "zinc",
    "1106": "vitaminA", "1162": "vitaminC", "1253": "cholesterol",
    "1009": "starch", "1010": "sucrose", "1011": "glucose", "1012": "fructose", "1051": "water",
    "1235": "addedSugar", "1258": "saturatedFat", "1257": "transFat",
    "1104": "vitaminAIU", "1107": "betaCarotene", "1165": "vitaminB1",
    "1166": "vitaminB2", "1175": "vitaminB6", "1178": "vitaminB12",
    "1176": "biotin", "1177": "folate", "1167": "niacin", "1170": "vitaminB5",
    "1111": "vitaminD2", "1112": "vitaminD3", "1114": "vitaminD",
    "1110": "vitaminDIU", "1109": "vitaminE", "1098": "copper",
    "1102": "molybdenum", "1103": "selenium", "1100": "iodine",
    "1096": "chromium", "1101": "manganese", "1180": "choline",
}


def products(stream):
    """Read one JSON array item at a time without loading the archive in memory."""
    decoder = json.JSONDecoder()
    buffer = ""
    while "[" not in buffer:
        chunk = stream.read(65536)
        if not chunk:
            raise ValueError("No product array in archive")
        buffer += chunk
    prefix, buffer = buffer.split("[", 1)
    if '"BrandedFoods"' not in prefix:
        raise ValueError("Expected USDA BrandedFoods array")
    need_item = True
    while True:
        buffer = buffer.lstrip()
        if not buffer:
            chunk = stream.read(65536)
            if not chunk:
                raise ValueError("Incomplete product array")
            buffer += chunk
            continue
        if buffer[0] == "]":
            if need_item:
                raise ValueError("Empty or incomplete product array")
            if (buffer[1:] + stream.read()).strip() != "}":
                raise ValueError("Unexpected data after product array")
            return
        if not need_item:
            if buffer[0] != ",":
                raise ValueError("Invalid separator in product array")
            buffer = buffer[1:]
            need_item = True
            continue
        try:
            value, position = decoder.raw_decode(buffer)
        except json.JSONDecodeError:
            chunk = stream.read(65536)
            if not chunk:
                raise ValueError("Invalid or truncated product")
            buffer += chunk
            continue
        if not isinstance(value, dict):
            raise ValueError("Invalid product")
        yield value
        buffer = buffer[position:]
        need_item = False


def convert(item, source=SOURCE):
    product_id = str(item.get("fdcId", ""))
    name = item.get("description")
    if not product_id.isdigit() or not isinstance(name, str) or not name.strip():
        raise ValueError("Product has no valid FDC ID or description")
    nutrients = {name: None for name in NUTRIENTS.values()}
    for entry in item.get("foodNutrients", []):
        nutrient = entry.get("nutrient") or {}
        key = NUTRIENTS.get(str(nutrient.get("id")))
        amount = entry.get("amount")
        if key and isinstance(amount, (float, int)) and not isinstance(amount, bool) and math.isfinite(amount) and amount >= 0:
            nutrients[key] = amount
    portions = []
    size = item.get("servingSize")
    unit = str(item.get("servingSizeUnit") or "").strip().lower()
    basis = SERVING_BASIS.get(unit, "unknown")
    if isinstance(size, (int, float)) and math.isfinite(size) and 0 < size <= 5000 and basis != "unknown":
        label = item.get("householdServingFullText") or "Serving"
        portions.append({"id": "label-serving", "label": str(label), "grams" if basis == "g" else "ml": size, "amount": 1, "source": "label"})
    brand = item.get("brandName") or item.get("brandOwner") or None
    barcode = item.get("gtinUpc") or None
    return [product_id, name, brand, barcode, source, basis,
            json.dumps(nutrients, ensure_ascii=False, separators=(",", ":")),
            json.dumps(portions, ensure_ascii=False, separators=(",", ":"))]


def connection_environment():
    url = os.environ.get("DATABASE_URL")
    if not url:
        envfile = Path(__file__).resolve().parents[1] / ".env"
        if envfile.exists():
            for line in envfile.read_text().splitlines():
                if line.startswith("DATABASE_URL="):
                    url = line.split("=", 1)[1].strip().strip("'").strip('"')
                    break
    if not url:
        raise ValueError("Set DATABASE_URL or configure server/.env")
    parsed = urlparse(url)
    if parsed.scheme not in ("postgres", "postgresql") or not parsed.hostname or not parsed.path:
        raise ValueError("DATABASE_URL must be a PostgreSQL URL")
    options = parse_qs(parsed.query)
    if options.get("schema", ["public"]) != ["public"]:
        raise ValueError("This importer requires the public database schema")
    env = os.environ.copy()
    env.update({
        "PGHOST": options.get("host", [parsed.hostname])[0],
        "PGPORT": str(parsed.port or 5432),
        "PGDATABASE": unquote(parsed.path.lstrip("/")),
        "PGUSER": unquote(parsed.username or ""),
        "PGPASSWORD": unquote(parsed.password or ""),
        "PGCLIENTENCODING": "UTF8",
    })
    if "sslmode" in options:
        env["PGSSLMODE"] = options["sslmode"][0]
    return env


@contextmanager
def open_products(path):
    if path.suffix == ".gz":
        with gzip.open(path, "rt", encoding="utf-8") as stream:
            yield (json.loads(line) for line in stream if line.strip())
    else:
        with zipfile.ZipFile(path) as archive:
            names = [name for name in archive.namelist() if name.endswith(".json")]
            if len(names) != 1:
                raise ValueError("Expected exactly one JSON file in the ZIP")
            with archive.open(names[0]) as raw:
                yield products(io.TextIOWrapper(raw, encoding="utf-8-sig"))


def main():
    if len(sys.argv) != 2:
        raise ValueError("Usage: import-usda-branded.py <USDA ZIP or selected JSONL.gz>")
    path = Path(sys.argv[1])
    selected = path.suffix == ".gz"
    match = re.search(r"(\d{4}-\d{2}-\d{2})", path.name)
    source = "USDA Selected Brands" if selected else SOURCE
    if match:
        source += f" ({match.group(1)})"
    process = subprocess.Popen(
        ["psql", "-X", "--set", "ON_ERROR_STOP=1", "--quiet"],
        stdin=subprocess.PIPE, text=True, encoding="utf-8", env=connection_environment(),
    )
    assert process.stdin is not None
    count = 0
    try:
        process.stdin.write("BEGIN;\nCREATE TEMP TABLE branded_import (LIKE branded_foods INCLUDING DEFAULTS) ON COMMIT DROP;\n")
        process.stdin.write("\\copy branded_import (id, name, brand, barcode, source, basis_unit, nutrients, portions) FROM STDIN WITH (FORMAT csv)\n")
        writer = csv.writer(process.stdin, lineterminator="\n")
        with open_products(path) as items:
            for item in items:
                writer.writerow(convert(item, source))
                count += 1
                if count % 50000 == 0:
                    print(f"Read {count} products", file=sys.stderr, flush=True)
        if count == 0:
            raise ValueError("The archive has no products")
        process.stdin.write("\\.\nLOCK TABLE branded_foods IN SHARE ROW EXCLUSIVE MODE;\n")
        if not selected:
            process.stdin.write("DELETE FROM branded_foods WHERE source = 'USDA Branded Foods' OR source LIKE 'USDA Branded Foods (%';\n")
        # Selected imports never replace full USDA records or other providers.
        process.stdin.write("""
          INSERT INTO branded_foods (id, name, brand, barcode, source, basis_unit, nutrients, portions)
          SELECT id, name, brand, barcode, source, basis_unit, nutrients, portions FROM branded_import
          ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, brand=EXCLUDED.brand,
            barcode=EXCLUDED.barcode, source=EXCLUDED.source, basis_unit=EXCLUDED.basis_unit,
            nutrients=EXCLUDED.nutrients, portions=EXCLUDED.portions
          WHERE branded_foods.source LIKE 'USDA Selected Brands%';
          COMMIT;
        """)
        process.stdin.close()
        if process.wait() != 0:
            raise RuntimeError("Database import failed")
    except BaseException:
        if not process.stdin.closed:
            process.stdin.close()
        process.wait()
        raise
    print(f"Processed {count} branded foods.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, zipfile.BadZipFile, RuntimeError) as error:
        print(f"Import failed: {error}", file=sys.stderr)
        sys.exit(1)
