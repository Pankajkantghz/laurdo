import { describe, expect, it } from "vitest";
import { findFood, scaleFood, searchFoods } from "../src/features/nutrition/food-catalog.service";
import { calculateServing } from "../src/features/nutrition/servings";

describe("food catalog", () => {
  it("keeps whey flavors separate with their own label servings", () => {
    const chocolate = searchFoods("dymatize gourmet chocolate", 0).foods[0];
    const vanilla = searchFoods("dymatize gourmet vanilla", 0).foods[0];
    expect(chocolate.id).not.toBe(vanilla.id);
    expect(calculateServing(chocolate, "label-scoop-32g", 1).nutrients.calories).toBeCloseTo(120);
    expect(calculateServing(vanilla, "label-scoop-30g", 1).nutrients.calories).toBeCloseTo(110);
  });
  it("finds verified products across brands and preserves the specified serving", () => {
    expect(searchFoods("amul milk", 0).foods.map(food => food.name)).toContain("Amul Gold Full Cream Milk, Pasteurized");
    expect(searchFoods("nakpro whey protien", 0).foods[0].brand).toBe("Nakpro");
    const yogurt = searchFoods("chobani greek yogurt", 0).foods[0];
    expect(calculateServing(yogurt, "label-170g", 0.5).nutrients.protein).toBeCloseTo(8);
    const oats = searchFoods("030000010402", 0).foods[0];
    expect(oats.brand).toBe("Quaker");
    expect(calculateServing(oats, "label-40g", 1).nutrients.calories).toBeCloseTo(150);
  });
  it("finds branded milk and misspelled whey and scales their label servings", () => {
    const milk = searchFoods("amul milk", 0).foods[0];
    expect(milk.name).toBe("Amul Taaza UHT Milk");
    const milkServing = calculateServing(milk, "label-200ml", 1);
    expect(milkServing.volumeMl).toBe(200);
    expect(milkServing.nutrients.calories).toBeCloseTo(116.4);
    const whey = searchFoods("nackpro whey protein", 0).foods[0];
    expect(whey.brand).toBe("Nakpro");
    const scoop = calculateServing(whey, "label-scoop-35g", 1);
    expect(scoop.nutrients.protein).toBeCloseTo(28);
    expect(scoop.nutrients.calories).toBeCloseTo(140.35);
    expect(scoop.nutrients.fibre).toBeNull();
  });
  it("searches Indian aliases and pages through the complete catalog", () => {
    expect(searchFoods("besan", 0).foods.some(food => food.id === "174288")).toBe(true);
    const first = searchFoods("", 0);
    const second = searchFoods("", 30);
    expect(first.total).toBeGreaterThan(13000);
    expect(first.foods).toHaveLength(30);
    expect(second.foods[0].id).not.toBe(first.foods[0].id);
  });

  it("ranks whole-word food matches ahead of incidental substrings", () => {
    const results = searchFoods("boiled egg", 0, 100).foods;
    const egg = results.findIndex(food => /\beggs?\b/i.test(food.name));
    const eggplant = results.findIndex(food => /eggplant/i.test(food.name));
    expect(egg).toBeGreaterThanOrEqual(0);
    expect(eggplant).toBeGreaterThan(egg);
    expect(searchFoods("boiled eggs", 0, 100).foods.some(food => /\begg\b/i.test(food.name))).toBe(true);
    const first = searchFoods("boiled egg", 0, 1).foods[0];
    const second = searchFoods("boiled egg", 1, 1).foods[0];
    expect(first.id).not.toBe(second.id);
  });

  it("finds plain cow milk for common possessive and plural spellings", () => {
    const variants = ["cows milk", "cow's milk", "cow’s milk", "cow milk"];
    for (const query of variants) {
      const results = searchFoods(query, 0, 30).foods;
      expect(results.some(food => food.id === "172217")).toBe(true);
      expect(results.some(food => food.id === "171265")).toBe(true);
    }
    expect(searchFoods("cow's milk", 0, 1).foods[0].id).toBe(searchFoods("cows milk", 0, 1).foods[0].id);
    expect(searchFoods("!!!", 0).foods).toEqual([]);
  });

  it("prioritizes direct food names across unrelated searches", () => {
    const banana = searchFoods("banana", 0, 1000).foods;
    expect(banana[0].name).toMatch(/^bananas?\b/i);
    expect(banana.findIndex(food => /babyfood/i.test(food.name))).toBeGreaterThan(0);

    const paneer = searchFoods("paneer", 0, 20).foods;
    expect(paneer[0].name).toBe("Cheese, paneer");

    const oats = searchFoods("oats", 0, 20).foods;
    expect(oats[0].name).toMatch(/^oats\b/i);

    const rice = searchFoods("rice", 0, 20).foods;
    expect(rice[0].name).toMatch(/^rice\b/i);
    expect(searchFoods("banana", 0, 1).foods[0].id).not.toBe(searchFoods("banana", 1, 1).foods[0].id);
  });

  it("scales nutrients by weight without turning missing values into zero", () => {
    const food = findFood("173944")!;
    const half = scaleFood(food, 50);
    expect(half.calories).toBe(food.nutrients.calories! / 2);
    expect(half.protein).toBe(food.nutrients.protein! / 2);
    expect(half.micronutrients.vitaminB1).toBe(0.0155);
    expect(half.micronutrients.iodine).toBeNull();
    const missing = findFood("174780")!;
    expect(scaleFood(missing, 50).micronutrients.iron).toBeNull();
    const incomplete = { ...food, nutrients: { ...food.nutrients, fibre: null, calories: null } };
    const partial = scaleFood(incomplete, 50);
    expect(partial.missingNutrients).toEqual(["calories", "fibre"]);
    expect(partial.calories).toBe(0);
    expect(partial.fibre).toBe(0);
  });
});
