import { prisma } from "../../loaders/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { normaliseNutrients } from "./nutrients.js";
import type { Food } from "./food-catalog.service.js";
import { searchTerms } from "./search-text.js";

const mapFood = (food: { id: string; name: string; brand: string | null; barcode: string | null; source: string; basisUnit: string; nutrients: Prisma.JsonValue; portions: Prisma.JsonValue }): Food => ({
  id: food.id,
  name: food.name,
  aliases: [],
  brand: food.brand,
  barcode: food.barcode,
  basisUnit: food.basisUnit,
  source: food.source,
  nutrients: normaliseNutrients(food.nutrients as Record<string, number | null>),
  portions: (food.portions as Food["portions"]).map(portion =>
    portion.id === "label-serving" ? { ...portion, source: "label" } : portion),
});

export const searchSimilarBrandedFoods = async (phrase: string, offset: number, limit: number) => {
  const [count, rows] = await Promise.all([
    prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT count(*) AS total FROM branded_foods
      WHERE ${phrase} <% lower(name || ' ' || coalesce(brand, ''))`,
    prisma.$queryRaw<Array<Parameters<typeof mapFood>[0]>>`
      SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions
      FROM branded_foods
      WHERE ${phrase} <% lower(name || ' ' || coalesce(brand, ''))
      ORDER BY ${phrase} <<-> lower(name || ' ' || coalesce(brand, '')), name, id
      LIMIT ${limit} OFFSET ${offset}`,
  ]);
  return { foods: rows.map(mapFood), total: Number(count[0].total) };
};


export const findBrandedByBarcodes = async (barcodes: string[]) => {
  const rows = await prisma.brandedFood.findMany({ where: { barcode: { in: barcodes } }, orderBy: { id: "asc" } });
  return rows.map(mapFood);
};

export const findBrandedFood = async (id: string): Promise<Food | undefined> => {
  const row = await prisma.brandedFood.findUnique({ where: { id } });
  return row ? mapFood(row) : undefined;
};

export const searchBrandedFoods = async (query: string, offset: number, limit: number, tier?: "exact" | "partial") => {
  const words = searchTerms(query);
  const phrase = words.join(" ");
  if (query.trim() && words.length === 0) return { foods: [], total: 0 };
  const expression = words.map(word => word.length > 3 && word.endsWith("s") && !word.endsWith("ss")
    ? `(${word}:* | ${word.slice(0, -1)}:*)` : `${word}:*`).join(" & ");
  const exactExpression = words.map(word => {
    const forms = [word, `${word}s`, `${word}es`];
    if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) forms.push(word.slice(0, -1));
    return `(${forms.join(" | ")})`;
  }).join(" & ");
  const condition = words.length
    ? prisma.$queryRaw<[{ count: bigint }]>`
        SELECT count(*)::bigint AS count FROM branded_foods
        WHERE to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(barcode, ''))
          @@ to_tsquery('simple', ${expression})
          AND (${tier ?? "all"} = 'all' OR (to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(barcode, ''))
            @@ to_tsquery('simple', ${exactExpression})) = ${tier === "exact"})`
    : prisma.$queryRaw<[{ count: bigint }]>`SELECT count(*)::bigint AS count FROM branded_foods`;
  const rows = limit === 0 ? Promise.resolve([]) : words.length
    ? prisma.$queryRaw<Array<{ id: string; name: string; brand: string | null; barcode: string | null; source: string; basisUnit: string; nutrients: Prisma.JsonValue; portions: Prisma.JsonValue }>>`
        SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions FROM branded_foods
          WHERE to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(barcode, ''))
            @@ to_tsquery('simple', ${expression})
            AND (${tier ?? "all"} = 'all' OR (to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(barcode, ''))
              @@ to_tsquery('simple', ${exactExpression})) = ${tier === "exact"})
        ORDER BY CASE
          WHEN barcode = ${words.join("")} THEN -1
          WHEN lower(name) = ${phrase} THEN 0
          WHEN lower(name) LIKE ${`${phrase}%`} THEN 1
          WHEN lower(name) LIKE ${`%${phrase}%`} THEN 2
          WHEN to_tsvector('simple', name) @@ to_tsquery('simple', ${exactExpression}) THEN 3
          WHEN to_tsvector('simple', name) @@ to_tsquery('simple', ${expression}) THEN 4
          ELSE 5 END,
          char_length(name), name, id
        LIMIT ${limit} OFFSET ${offset}`
    : prisma.brandedFood.findMany({ orderBy: { id: "asc" }, take: limit, skip: offset });
  const [count, products] = await Promise.all([condition, rows]);
  return { total: Number(count[0].count), foods: products.map(mapFood) };
};
