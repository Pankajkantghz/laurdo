// USDA FoodData Central SR Legacy, Foundation Foods, and FNDDS. Values per 100 g, CC0 1.0.
// https://fdc.nal.usda.gov/download-datasets/
import { normaliseNutrients, nutrientsForWeight, type NutrientKey } from "./nutrients.js";
import foodSeed from "./data/usda-sr-legacy.json";
import { normalizeSearchText, searchTerms } from "./search-text.js";
import { compareFoodRelevance } from "./food-relevance.js";

export type Food = {
  id: string;
  name: string;
  aliases: string[];
  source: string;
  brand?: string | null;
  barcode?: string | null;
  basisUnit: string;
  nutrients: Record<string, number | null>;
  portions: { id?: string; label: string; grams?: number | null; ml?: number | null; amount?: number }[];
};

const primaryNutrients = new Set<NutrientKey>(["calories", "protein", "carbs", "fat", "fibre"]);

// The unbranded USDA catalog is shipped as a local seed, so index it in memory.
// Trigrams narrow substring searches without excluding aliases or partial words.
// These aliases name the same USDA cow-milk entries; they do not change their nutrients.
const curatedAliases: Record<string, string[]> = {
  "172217": ["cow milk", "cow's milk", "cows milk", "whole milk"],
  "171265": ["cow milk", "cow's milk", "cows milk", "whole milk"],
};
const catalog = foodSeed.map(food => curatedAliases[food.id] ? { ...food, aliases: [...new Set([...food.aliases, ...curatedAliases[food.id]])] } : food);
const foodsById = new Map(catalog.map(food => [food.id, food]));
const searchableFoods = catalog.map(food => normalizeSearchText([food.name, ...food.aliases].join(" ")));
const substringIndex = new Map<string, number[]>();
for (let index = 0; index < searchableFoods.length; index++) {
  const text = searchableFoods[index];
  const grams = new Set<string>();
  for (let i = 0; i <= text.length - 3; i++) grams.add(text.slice(i, i + 3));
  for (const gram of grams) {
    const matches = substringIndex.get(gram);
    if (matches) matches.push(index);
    else substringIndex.set(gram, [index]);
  }
}

export const searchFoods = (query: string, offset: number, limit = 30) => {
  const terms = searchTerms(query);
  if (query.trim() && !terms.length) return { foods: [], total: 0 };
  let candidates: number[] | undefined;
  for (const term of terms) {
    const stem = term.length > 3 && term.endsWith("s") && !term.endsWith("ss") ? term.slice(0, -1) : term;
    for (let i = 0; i <= stem.length - 3; i++) {
      const indexed = substringIndex.get(stem.slice(i, i + 3)) ?? [];
      if (!candidates || indexed.length < candidates.length) candidates = indexed;
    }
  }
  const matches = (candidates ?? catalog.map((_, index) => index)).filter(index => {
    const searchable = searchableFoods[index];
    return terms.every(term => searchable.includes(term) || (term.length > 3 && term.endsWith("s") && !term.endsWith("ss") && searchable.includes(term.slice(0, -1))));
  }).map(index => catalog[index]);
  if (terms.length) {
    // Whole words (including simple plurals) are more useful than incidental
    // substring matches, such as "egg" in "eggplant".
    matches.sort((a, b) => compareFoodRelevance(a, b, query));
    return { foods: matches.slice(offset, offset + limit), total: matches.length };
  }
  return { foods: matches.slice(offset, offset + limit), total: matches.length };
};

export const findFood = (id: string) => foodsById.get(id);

export const scaleFood = (food: Food, grams: number) => {
  const nutrients = normaliseNutrients(food.nutrients);
  const scaledNutrients = nutrientsForWeight(nutrients, grams);
  const required = ["calories", "protein", "carbs", "fat", "fibre"] as const;
  const missingNutrients = required.filter(key => nutrients[key] === null);
  return {
    name: food.brand ? `${food.name} · ${food.brand}` : food.name,
    calories: scaledNutrients.calories ?? 0,
    protein: scaledNutrients.protein ?? 0,
    carbs: scaledNutrients.carbs ?? 0,
    fat: scaledNutrients.fat ?? 0,
    fibre: scaledNutrients.fibre ?? 0,
    missingNutrients,
    foodId: food.id,
    grams,
    micronutrients: Object.fromEntries(
      Object.entries(scaledNutrients).filter(([key]) => !primaryNutrients.has(key as NutrientKey)),
    ) as Record<string, number | null>,
  };
};
