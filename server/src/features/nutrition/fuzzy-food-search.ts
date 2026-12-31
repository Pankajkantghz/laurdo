import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../loaders/prisma.js";
import { normaliseNutrients } from "./nutrients.js";
import { searchTerms } from "./search-text.js";
import type { Food } from "./food-catalog.service.js";

type Source = "branded" | "open";
type Row = { id: string; name: string; brand: string | null; barcode: string | null; source: string;
  basisUnit: string; nutrients: Record<string, number | null>; portions: Food["portions"] };

// Bound fuzzy work and keep the same candidate pool on every page.
export const FUZZY_SOURCE_LIMIT = 200;
export const searchFuzzyDatabase = async (query: string, source: Source): Promise<Food[]> => {
  const words = searchTerms(query).slice(0, 8);
  if (!words.length || !words.some(word => word.length >= 4 || /^\p{L}{3}$/u.test(word))
    || !words.some(word => /\p{L}/u.test(word))) return [];
  // Table names are selected from this fixed list. All search values are parameters.
  const table = Prisma.raw(source === "branded" ? "branded_foods" : "open_food_facts");
  const text = Prisma.sql`lower(name || ' ' || coalesce(brand, ''))`;
  const thresholds = words.filter(word => word.length > 2 && !/\d/u.test(word))
    .map(word => word.length === 3 ? 0.28 : word.length === 4 ? 0.34 : 0.40);
  if (!thresholds.length) return [];
  const indexThreshold = String(Math.min(...thresholds));
  const conditions = words.map(word => word.length <= 2 || /\d/u.test(word)
    ? Prisma.sql`to_tsvector('simple', name || ' ' || coalesce(brand, '') || ' ' || coalesce(barcode, ''))
        @@ to_tsquery('simple', ${word + ":*"})`
    : Prisma.sql`${word} <% ${text} AND word_similarity(${word}, ${text}) >= ${word.length === 3 ? 0.28 : word.length === 4 ? 0.34 : 0.40}`);
  const scores = words.map(word => word.length <= 2 || /\d/u.test(word)
    ? Prisma.sql`1.0::real` : Prisma.sql`word_similarity(${word}, ${text})`);
  const rows = await prisma.$transaction(async tx => {
    // Use the strictest safe index filter and keep it local to this transaction.
    await tx.$queryRaw`SELECT set_config('pg_trgm.word_similarity_threshold', ${indexThreshold}, true)`;
    return tx.$queryRaw<Row[]>(Prisma.sql`
      SELECT id, name, brand, barcode, source, basis_unit AS "basisUnit", nutrients, portions
      FROM ${table}
      WHERE ${Prisma.join(conditions, " AND ")}
      ORDER BY least(${Prisma.join(scores, ", ")}) DESC,
        (${Prisma.join(scores, " + ")}) DESC, char_length(name), name, id
      LIMIT ${FUZZY_SOURCE_LIMIT}`);
  });
  return rows.map(row => ({
    ...row, aliases: [], nutrients: normaliseNutrients(row.nutrients),
    ...(source === "open" && row.barcode ? { sourceUrl: `https://world.openfoodfacts.org/product/${row.barcode}` } : {}),
    portions: row.portions.map(portion => portion.id === "label-serving" ? { ...portion, source: "label" as const } : portion),
  }));
};
