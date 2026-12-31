import { afterEach, describe, expect, it, vi } from "vitest";
import { findExternalFood, mapFatSecret, mapFdc, mapNutritionix, mapOpenFoodFacts, searchExternalFoods } from "../src/features/nutrition/external-foods.js";
import { foodIdSchema } from "../src/features/nutrition/food-id.js";
import { calculateServing } from "../src/features/nutrition/servings.js";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("external food sources", () => {
  it("maps Open Food Facts and retains unknown nutrients", () => {
    const food = mapOpenFoodFacts({ code: "8901234567890", product_name: "Milk", brands: "Example",
      nutrition_data_per: "100ml", nutriments: { "energy-kcal_100g": 60, proteins_100g: 3, sodium_100g: 0.04 } })!;
    expect(food.basisUnit).toBe("ml");
    expect(food.nutrients.sodium).toBe(40);
    expect(calculateServing(food, "ml", 200).nutrients.calories).toBe(120);
    expect(mapOpenFoodFacts({ code: "invalid" })).toBeUndefined();
  });

  it("scales FatSecret and Nutritionix label servings to their own basis", () => {
    const fat = mapFatSecret({ food: { food_id: "123", food_name: "Whey", servings: {
      serving: { metric_serving_amount: "30", metric_serving_unit: "g", calories: "120", protein: "24", serving_description: "1 scoop" },
    } } })!;
    expect(calculateServing(fat, "label-serving", 2).nutrients.protein).toBe(48);
    const nx = mapNutritionix({ nix_item_id: "a".repeat(24), food_name: "Whey", serving_weight_grams: 30,
      nf_calories: 120, nf_protein: 24 })!;
    expect(calculateServing(nx, "label-serving", 1).nutrients.calories).toBeCloseTo(120);
    expect(mapFdc({ fdcId: 123, description: "Milk", dataType: "Branded", servingSizeUnit: "unknown" })).toBeUndefined();
    for (const id of [fat.id, nx.id, "123", "off:8901234567890", "fdc:123"]) expect(foodIdSchema.safeParse(id).success).toBe(true);
    expect(foodIdSchema.safeParse("off:../../etc").success).toBe(false);
  });

  it("searches and retrieves Open Food Facts with stable IDs", async () => {
    vi.stubEnv("OPEN_FOOD_FACTS_ENABLED", "true");
    vi.stubEnv("FATSECRET_CLIENT_ID", "");
    vi.stubEnv("NUTRITIONIX_APP_ID", "");
    vi.stubEnv("FDC_API_KEY", "");
    const product = { code: "8901234567890", product_name: "Test milk", nutriments: { "energy-kcal_100g": 60 } };
    vi.stubGlobal("fetch", vi.fn(async (input: string) => ({
      ok: true, json: async () => input.includes("search.pl") ? { products: [product] } : { product },
    })));
    const foods = await searchExternalFoods("test milk");
    expect(foods[0].id).toBe("off:8901234567890");
    expect((await findExternalFood(foods[0].id))?.name).toBe("Test milk");
  });
});
