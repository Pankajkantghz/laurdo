import { Prisma } from "../../generated/prisma/client.js";
import type { Food } from "./food-catalog.service.js";
import { normaliseNutrients, nutrientsForWeight, nutrientUnits, type NutrientKey } from "./nutrients.js";

export type ServingOption = {
  id: string;
  label: string;
  grams: number | null;
  ml: number | null;
  source: "USDA" | "standard" | "label";
};

const metricUnits = [
  { id: "g", label: "g", grams: 1, ml: null },
  { id: "custom_g", label: "Custom weight (g)", grams: 1, ml: null },
  { id: "kg", label: "kg", grams: 1000, ml: null },
  { id: "oz", label: "oz", grams: 28.349523125, ml: null },
  { id: "lb", label: "lb", grams: 453.59237, ml: null },
];
const volumeUnits = [
  { id: "ml", label: "ml", ml: 1 },
  { id: "custom_ml", label: "Custom volume (ml)", ml: 1 },
  { id: "l", label: "L", ml: 1000 },
  { id: "fl_oz_us", label: "US fl oz", ml: 29.5735295625 },
  { id: "cup_us", label: "US cup", ml: 236.5882365 },
  { id: "cup_metric", label: "Metric cup", ml: 250 },
  { id: "tbsp_us", label: "US tbsp", ml: 14.78676478125 },
  { id: "tbsp_metric", label: "Metric tbsp", ml: 15 },
  { id: "tsp_us", label: "US tsp", ml: 4.92892159375 },
  { id: "tsp_metric", label: "Metric tsp", ml: 5 },
];

export const foodBasis = (food: Food): "g" | "ml" | "unknown" =>
  food.basisUnit === "g" || food.basisUnit === "ml" ? food.basisUnit : "unknown";

export const servingOptions = (food: Food): ServingOption[] => {
  const portions: ServingOption[] = food.portions.map((portion, index): ServingOption => ({
    id: portion.id || `legacy-${index}`, label: portion.label,
    grams: portion.grams ?? null, ml: portion.ml ?? null, source: portion.source ?? "USDA",
  })).filter(portion => (portion.grams !== null && portion.grams > 0) || (portion.ml !== null && portion.ml > 0));

  // Only infer density from an explicit USDA weight and volume for this same food.
  const volumePortions = portions.filter(p => p.grams !== null && p.ml !== null)
    .sort((a, b) => b.ml! - a.ml!);
  const largest = volumePortions[0];
  const referenceDensity = largest ? largest.grams! / largest.ml! : null;
  // Small household portions often have rounded weights. Conflicting densities
  // can indicate different food preparations, so they cannot be combined.
  const density = referenceDensity !== null && volumePortions.every(
    portion => Math.abs((portion.grams! / portion.ml!) / referenceDensity - 1) < 0.03,
  ) ? referenceDensity : null;
  const basis = foodBasis(food);
  const weights: ServingOption[] = basis === "g" || density !== null
    ? metricUnits.map(unit => ({ ...unit, ml: density === null ? null : new Prisma.Decimal(unit.grams).div(density).toNumber(), source: "standard" }))
    : [];
  const volumes: ServingOption[] = basis === "ml" || density !== null
    ? volumeUnits.map(unit => ({ ...unit, grams: density === null ? null : new Prisma.Decimal(unit.ml).mul(density).toNumber(), source: "standard" }))
    : [];
  return [...portions, ...weights, ...volumes];
};

export const nutritionGroups = [
  { id: "carbs", label: "Carbs and sugars", keys: ["carbs", "fibre", "sugar", "addedSugar", "glucose", "fructose", "sucrose", "starch"] },
  { id: "fat", label: "Fats and cholesterol", keys: ["fat", "saturatedFat", "transFat", "cholesterol"] },
  { id: "vitamins", label: "Vitamins", keys: ["vitaminA", "betaCarotene", "vitaminB1", "vitaminB2", "vitaminB5", "vitaminB6", "vitaminB12", "vitaminC", "vitaminD2", "vitaminE", "biotin", "folate", "niacin", "choline"] },
  { id: "minerals", label: "Minerals and water", keys: ["sodium", "calcium", "potassium", "magnesium", "iron", "zinc", "copper", "molybdenum", "selenium", "iodine", "chromium", "manganese", "water"] },
] as const;

export class ServingError extends Error {}

export const calculateServing = (food: Food, servingId: string, quantity: number) => {
  const option = servingOptions(food).find(item => item.id === servingId);
  if (!option) throw new ServingError("This serving is not available for the selected food.");
  const grams = option.grams === null ? null : new Prisma.Decimal(option.grams).mul(quantity).toNumber();
  const volumeMl = option.ml === null ? null : new Prisma.Decimal(option.ml).mul(quantity).toNumber();
  const basis = foodBasis(food);
  const basisAmount = basis === "g" ? grams : basis === "ml" ? volumeMl : null;
  if (basisAmount === null) throw new ServingError("The source does not provide a conversion for this serving.");
  if (basisAmount < 0.000001 || basisAmount > 5000) throw new ServingError("The selected amount must be between 0.000001 and 5000 g or ml.");
  const nutrients = nutrientsForWeight(normaliseNutrients(food.nutrients), basisAmount);
  const grouped = nutritionGroups.map(group => ({
    id: group.id, label: group.label,
    nutrients: group.keys.map(key => ({ key, value: nutrients[key as NutrientKey], unit: nutrientUnits[key as NutrientKey] })),
  }));
  return {
    foodId: food.id, source: food.source, brand: food.brand ?? null, barcode: food.barcode ?? null,
    serving: { id: option.id, label: option.label, quantity, source: option.source },
    grams, volumeMl, basisUnit: basis, basisAmount,
    summary: Object.fromEntries((["calories", "protein", "carbs", "fat", "fibre"] as const).map(key => [
      key, { value: nutrients[key], unit: nutrientUnits[key] },
    ])),
    nutrients, nutrientUnits, groups: grouped,
  };
};
