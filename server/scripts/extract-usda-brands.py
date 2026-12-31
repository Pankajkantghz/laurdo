#!/usr/bin/env python3
"""Extract selected USDA branded products to a compressed JSONL catalog."""
import argparse
import gzip
import io
import json
import re
import runpy
import sys
import zipfile
from pathlib import Path

DEFAULT_BRANDS = [
    "Amul", "Nakpro", "MuscleBlaze", "Optimum Nutrition", "Dymatize", "Myprotein",
    "Avvatar", "Asitis", "The Whole Truth", "Nutrabay", "BigMuscles", "Pintola",
    "Britannia", "Mother Dairy", "Haldiram", "MDH", "Fortune", "Patanjali",
    "Epigamia", "Saffola", "Nestle", "Nescafé", "Quaker", "Chobani", "Fage",
    "Oikos", "Danone", "Fage", "Kellogg", "General Mills", "Kraft", "Heinz",
    "Pepsi", "Coca-Cola", "Fairlife", "Fage", "Fage Total", "Oatly", "Alpro",
    "Arla", "Lactalis", "Danone", "Growth Supplements", "Integralmedica",
    "Max Titanium", "Whey Grego", "Quest Nutrition", "Garden of Life",
    "Orgain", "BSN", "Cellucor", "Grenade", "Bulk", "Applied Nutrition",
    "Unilever", "Mondelez", "Sadia", "Perdigão", "Itambé",
]


def compact(product, nutrient_ids):
    result = {key: product[key] for key in (
        "fdcId", "description", "brandName", "brandOwner", "gtinUpc",
        "servingSize", "servingSizeUnit", "householdServingFullText"
    ) if key in product}
    result["foodNutrients"] = [
        {"nutrient": {"id": entry["nutrient"]["id"]}, "amount": entry["amount"]}
        for entry in product.get("foodNutrients", [])
        if isinstance(entry.get("nutrient"), dict) and str(entry["nutrient"].get("id")) in nutrient_ids
        and "amount" in entry
    ]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--brand", action="append", help="Override default brand list; repeat for each brand")
    args = parser.parse_args()
    brands = sorted(set(args.brand or DEFAULT_BRANDS), key=len, reverse=True)
    pattern = re.compile(r"(?<!\w)(?:" + "|".join(re.escape(b) for b in brands) + r")(?!\w)", re.I)
    helpers = runpy.run_path(str(Path(__file__).with_name("import-usda-branded.py")))
    products = helpers["products"]
    nutrient_ids = helpers["NUTRIENTS"]
    count = 0
    with zipfile.ZipFile(args.archive) as archive:
        names = [name for name in archive.namelist() if name.endswith(".json")]
        if len(names) != 1:
            raise ValueError("Expected one JSON file in the USDA archive")
        with archive.open(names[0]) as raw, gzip.open(args.output, "wt", encoding="utf-8", compresslevel=9) as output:
            for product in products(io.TextIOWrapper(raw, encoding="utf-8-sig")):
                brand = " ".join(str(product.get(key) or "") for key in ("brandName", "brandOwner"))
                if not pattern.search(brand):
                    continue
                output.write(json.dumps(compact(product, nutrient_ids), ensure_ascii=False, separators=(",", ":")) + "\n")
                count += 1
                if count % 10000 == 0:
                    print(f"Selected {count} products", file=sys.stderr, flush=True)
    print(f"Selected {count} products into {args.output}")


if __name__ == "__main__":
    main()
