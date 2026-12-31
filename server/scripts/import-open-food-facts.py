#!/usr/bin/env python3
"""Stream an Open Food Facts JSONL export into the local PostgreSQL catalog."""
import argparse
import csv
import gzip
import json
import math
import re
import runpy
import subprocess
import sys
from pathlib import Path

# OFF values ending in _100g are normalized per 100 g or per 100 ml.
NUTRIENTS = {
    "energy-kcal": ("calories", 1), "proteins": ("protein", 1),
    "carbohydrates": ("carbs", 1), "fat": ("fat", 1), "fiber": ("fibre", 1),
    "sugars": ("sugar", 1), "added-sugars": ("addedSugar", 1),
    "saturated-fat": ("saturatedFat", 1), "trans-fat": ("transFat", 1),
    "sodium": ("sodium", 1000), "calcium": ("calcium", 1000),
    "iron": ("iron", 1000), "potassium": ("potassium", 1000),
    "magnesium": ("magnesium", 1000), "zinc": ("zinc", 1000),
}


def convert(product):
    code = str(product.get("code") or "")
    name = product.get("product_name") or product.get("product_name_en")
    if not re.fullmatch(r"\d{8,14}", code) or not isinstance(name, str) or not name.strip():
        return None
    values = product.get("nutriments") or {}
    nutrients = {}
    for key, (target, factor) in NUTRIENTS.items():
        try:
            value = float(values[key + "_100g"])
            if math.isfinite(value) and value >= 0:
                nutrients[target] = value * factor
        except (KeyError, ValueError, TypeError):
            pass
    if "calories" not in nutrients:
        return None
    clean = lambda s: " ".join(str(s).split())[:500]
    basis = "ml" if product.get("nutrition_data_per") == "100ml" else "g"
    return ["off:" + code, clean(name), clean(product.get("brands") or "") or None,
            code, "Open Food Facts", basis, json.dumps(nutrients, separators=(",", ":")), "[]"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, help="Official .jsonl or .jsonl.gz export")
    parser.add_argument("--country", action="append", default=[], help="OFF country tag, e.g. en:india; repeat to include more")
    parser.add_argument("--limit", type=int, default=0, help="Maximum imported rows, for a test run")
    args = parser.parse_args()
    if args.limit < 0:
        parser.error("--limit must be nonnegative")
    env = runpy.run_path(str(Path(__file__).with_name("import-usda-branded.py")))["connection_environment"]()
    opener = gzip.open if args.file.suffix == ".gz" else open
    process = subprocess.Popen(["psql", "-X", "--set", "ON_ERROR_STOP=1", "--quiet"],
        stdin=subprocess.PIPE, text=True, encoding="utf-8", env=env)
    count = 0
    try:
        stream = process.stdin
        stream.write("BEGIN;\nCREATE TEMP TABLE off_import (LIKE open_food_facts INCLUDING DEFAULTS) ON COMMIT DROP;\n")
        stream.write("\\copy off_import (id, name, brand, barcode, source, basis_unit, nutrients, portions) FROM STDIN WITH (FORMAT csv)\n")
        writer = csv.writer(stream, lineterminator="\n")
        countries = set(args.country)
        with opener(args.file, "rt", encoding="utf-8") as source:
            for line in source:
                try:
                    product = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if not isinstance(product, dict) or (countries and not countries.intersection(product.get("countries_tags") or [])):
                    continue
                row = convert(product)
                if row is None:
                    continue
                writer.writerow(row)
                count += 1
                if count % 50000 == 0:
                    print(f"Read {count} products", file=sys.stderr, flush=True)
                if args.limit and count >= args.limit:
                    break
        if not count:
            raise ValueError("No eligible products found")
        stream.write("\\.\n")
        stream.write("""
          INSERT INTO open_food_facts (id, name, brand, barcode, source, basis_unit, nutrients, portions)
          SELECT DISTINCT ON (id) id, name, brand, barcode, source, basis_unit, nutrients, portions
          FROM off_import ORDER BY id
          ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, brand=EXCLUDED.brand,
            barcode=EXCLUDED.barcode, source=EXCLUDED.source, basis_unit=EXCLUDED.basis_unit,
            nutrients=EXCLUDED.nutrients, portions=EXCLUDED.portions;
          COMMIT;
        """)
        stream.close()
        if process.wait():
            raise RuntimeError("PostgreSQL import failed")
    except BaseException:
        if process.stdin and not process.stdin.closed:
            process.stdin.close()
        process.wait()
        raise
    print(f"Processed {count} Open Food Facts products.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, RuntimeError) as error:
        print(f"Import failed: {error}", file=sys.stderr)
        sys.exit(1)
