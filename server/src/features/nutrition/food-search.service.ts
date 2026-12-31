import { findBrandedFood, findBrandedByBarcodes, searchBrandedFoods } from "./branded-food.service.js";
import { findFood, findSeedFoodsByBarcodes, searchFoods, searchSimilarSeedFoods, type Food } from "./food-catalog.service.js";
import { barcodeVariants, isFoodBarcode } from "./barcodes.js";
import { normaliseNutrients } from "./nutrients.js";
import { searchTerms } from "./search-text.js";
import { findLocalOpenFood, findLocalOpenByBarcodes, searchLocalOpenFoods } from "./local-open-food-facts.js";
import { findExternalFood, searchExternalFoods } from "./external-foods.js";
import { compareFoodRelevance } from "./food-relevance.js";
import { FUZZY_SOURCE_LIMIT, searchFuzzyDatabase } from "./fuzzy-food-search.js";
import { interleaveSearchResults } from "./search-merge.js";

const correctQuery = (query: string) => query.trim().replace(/\b(?:protien|protinen)\b/gi, "protein");

const searchUncached = async (query: string, offset: number, limit: number) => {
  const end = offset + limit;
  const windowSize = Math.max(end, 3);
  const rank = (foods: Food[]) => foods.sort((a, b) => compareFoodRelevance(a, b, query));
  const finish = (foods: Food[], total: number) => ({
    foods: foods.slice(offset, end).map(food => ({ ...food, nutrients: normaliseNutrients(food.nutrients) })),
    total,
  });

  // Barcode equality uses B-tree indexes and avoids full-text ranking.
  if (isFoodBarcode(query)) {
    const variants = barcodeVariants(query);
    const [branded, open] = await Promise.all([
      findBrandedByBarcodes(variants),
      findLocalOpenByBarcodes(variants),
    ]);
    const matches = [...findSeedFoodsByBarcodes(variants), ...branded, ...open];
    const exact = [...new Map(matches.map(food => [food.id, food])).values()];
    exact.sort((a, b) => variants.indexOf(a.barcode ?? "") - variants.indexOf(b.barcode ?? "") || compareFoodRelevance(a, b, query));
    return finish(exact, exact.length);
  }

  // Query both persisted catalogs concurrently and fetch only the page window.
  const [branded, open] = await Promise.all([
    searchBrandedFoods(query, 0, windowSize),
    searchLocalOpenFoods(query, windowSize),
  ]);
  const seed = searchFoods(query, 0, windowSize, false);
  let total = seed.total + branded.total + open.total;
  let foods = interleaveSearchResults(seed.foods, branded.foods, open.foods);
  const terms = searchTerms(query);
  // A handful of literal matches can themselves be misspelled product labels.
  // Supplement sparse results with word-level corrections, keeping literals first.
  if (total < 3 && terms.some(word => word.length >= 3 && /\p{L}/u.test(word))) {
    const [similarBranded, similarOpen] = await Promise.all([
      searchFuzzyDatabase(query, "branded"),
      searchFuzzyDatabase(query, "open"),
    ]);
    const similarSeed = searchSimilarSeedFoods(query, FUZZY_SOURCE_LIMIT);
    const direct = foods;
    const seen = new Set(direct.map(food => food.id));
    const suggestions = interleaveSearchResults(similarSeed, similarBranded, similarOpen).filter(food => {
      if (seen.has(food.id)) return false;
      seen.add(food.id);
      return true;
    });
    foods = [...direct, ...suggestions];
    total = foods.length;
  }
  if (!open.total && process.env.FOOD_LIVE_SEARCH_ENABLED === "true") {
    const external = await searchExternalFoods(query);
    if (external.length) {
      foods = [...foods.slice(0, 3), ...external, ...foods.slice(3)];
      total += external.length;
    }
  }
  return finish(foods, total);
};

// Coalesce identical concurrent searches and retain a small, short-lived cache.
// Entries contain catalog data only and never include user information.
const cache = new Map<string, { expires: number; result: ReturnType<typeof searchUncached> }>();
export const searchFoodCatalog = (input: string, offset: number, limit: number) => {
  const query = correctQuery(input);
  const key = JSON.stringify([query.toLocaleLowerCase(), offset, limit]);
  const current = cache.get(key);
  if (current && current.expires > Date.now()) return current.result;
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  const result = searchUncached(query, offset, limit).catch(error => { cache.delete(key); throw error; });
  cache.set(key, { expires: Date.now() + 30_000, result });
  return result;
};

export const getFood = async (id: string): Promise<Food | undefined> =>
  findFood(id) ?? (id.startsWith("off:") ? await findLocalOpenFood(id) ?? (process.env.FOOD_LIVE_SEARCH_ENABLED === "true" ? await findExternalFood(id) : undefined)
    : id.includes(":") ? (process.env.FOOD_LIVE_SEARCH_ENABLED === "true" ? await findExternalFood(id) : undefined) : await findBrandedFood(id));
