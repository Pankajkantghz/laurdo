import { prisma } from "../../loaders/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import { normaliseNutrients } from "./nutrients.js";
import { searchTerms } from "./search-text.js";
import type { Food } from "./food-catalog.service.js";

type Row = { id: string; name: string; brand: string | null; barcode: string; source: string;
  basisUnit: string; nutrients: Record<string, number | null>; portions: Food["portions"] };
const map = (row: Row): Food => ({ ...row, aliases: [], nutrients: normaliseNutrients(row.nutrients),
  sourceUrl: `https://world.openfoodfacts.org/product/${row.barcode}` });

export const findLocalOpenByBarcodes = async (barcodes: string[]) => {
  if (!barcodes.length) return [];
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions
    FROM open_food_facts WHERE barcode IN (${Prisma.join(barcodes)}) ORDER BY id`;
  return rows.map(map);
};

export const findLocalOpenFood = async (id: string): Promise<Food | undefined> => {
  if (!/^off:\d{8,14}$/.test(id)) return undefined;
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions
    FROM open_food_facts WHERE id = ${id} LIMIT 1`;
  return rows[0] ? map(rows[0]) : undefined;
};

export const searchLocalOpenFoods = async (query: string, limit: number) => {
  const words = searchTerms(query);
  if (!words.length) return { foods: [], total: 0 };
  const expression = words.map(word => `${word}:*`).join(" & ");
  const phrase = words.join(" ");
  const [count, rows] = await Promise.all([
    prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT count(*)::bigint AS total FROM open_food_facts
      WHERE to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || barcode)
        @@ to_tsquery('simple', ${expression})`,
    prisma.$queryRaw<Row[]>`
      SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions
      FROM open_food_facts
      WHERE to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || barcode)
        @@ to_tsquery('simple', ${expression})
      ORDER BY CASE WHEN barcode = ${phrase} THEN 0 WHEN lower(name) = ${phrase} THEN 1
        WHEN lower(name) LIKE ${phrase + '%'} THEN 2 ELSE 3 END, char_length(name), name, id
      LIMIT ${limit}`,
  ]);
  return { foods: rows.map(map), total: Number(count[0].total) };
};

export const similarLocalOpenFoods = async (query: string, offset: number, limit: number) => {
  const phrase = searchTerms(query).join(" ");
  if (phrase.length < 4) return { foods: [], total: 0 };
  const [count, rows] = await Promise.all([
    prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT count(*)::bigint AS total FROM open_food_facts
      WHERE ${phrase} <% lower(name || ' ' || coalesce(brand, ''))`,
    prisma.$queryRaw<Row[]>`
      SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions
      FROM open_food_facts WHERE ${phrase} <% lower(name || ' ' || coalesce(brand, ''))
      ORDER BY ${phrase} <<-> lower(name || ' ' || coalesce(brand, '')), name, id
      LIMIT ${limit} OFFSET ${offset}`,
  ]);
  return { foods: rows.map(map), total: Number(count[0].total) };
};
