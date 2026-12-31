import { findBrandedFood, searchBrandedFoods, searchSimilarBrandedFoods } from "./branded-food.service.js";
import { findFood, searchFoods, type Food } from "./food-catalog.service.js";
import { normaliseNutrients } from "./nutrients.js";
import { searchTerms } from "./search-text.js";
import { compareFoodRelevance } from "./food-relevance.js";

export const searchFoodCatalog = async (query: string, offset: number, limit: number) => {
  const terms = searchTerms(query);
  const local = searchFoods(query, 0, Number.MAX_SAFE_INTEGER);
  let combined: Food[];
  let brandedTotal: number;
  if (!terms.length) {
    const localPage = local.foods.slice(offset, offset + limit);
    const branded = await searchBrandedFoods(query, Math.max(0, offset - local.total), limit - localPage.length);
    combined = [...localPage, ...branded.foods];
    brandedTotal = branded.total;
  } else {
    const branded = await searchBrandedFoods(query, 0, offset + limit);
    combined = [...local.foods, ...branded.foods]
      .sort((a, b) => compareFoodRelevance(a, b, query))
      .slice(offset, offset + limit);
    brandedTotal = branded.total;
  }
  if (local.total + brandedTotal === 0 && terms.join(" ").length >= 4 && terms.some(term => /\p{L}/u.test(term))) {
    return searchSimilarBrandedFoods(terms.join(" "), offset, limit);
  }
  const foods = combined.map(food => ({
    ...food,
    nutrients: normaliseNutrients(food.nutrients),
    basisUnit: food.basisUnit,
  }));
  return { foods, total: local.total + brandedTotal };
};

export const getFood = async (id: string): Promise<Food | undefined> =>
  findFood(id) ?? await findBrandedFood(id);
