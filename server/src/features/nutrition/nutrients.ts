import { Prisma } from "../../generated/prisma/client.js";

/** Nutrient names and units follow USDA FoodData Central definitions. */
export const nutrientUnits = {
  calories: "kcal", protein: "g", carbs: "g", fat: "g", fibre: "g",
  sugar: "g", glucose: "g", fructose: "g", sucrose: "g", starch: "g", water: "g", addedSugar: "g", saturatedFat: "g", transFat: "g",
  cholesterol: "mg", sodium: "mg",
  vitaminA: "µg RAE", vitaminAIU: "IU", betaCarotene: "µg",
  vitaminB1: "mg", vitaminB2: "mg", vitaminB6: "mg", vitaminB12: "µg",
  vitaminC: "mg", biotin: "µg", folate: "µg", niacin: "mg", vitaminB5: "mg",
  vitaminD2: "µg", vitaminD3: "µg", vitaminD: "µg", vitaminDIU: "IU",
  vitaminE: "mg", calcium: "mg", potassium: "mg", magnesium: "mg",
  iron: "mg", zinc: "mg", copper: "mg", molybdenum: "µg", selenium: "µg",
  iodine: "µg", chromium: "µg", manganese: "mg", choline: "mg",
} as const;

export type NutrientKey = keyof typeof nutrientUnits;
export type NutrientValues = Record<NutrientKey, number | null>;

export const normaliseNutrients = (values: Record<string, number | null | undefined>): NutrientValues =>
  Object.fromEntries(Object.keys(nutrientUnits).map(key => [key, values[key] ?? null])) as NutrientValues;

export const nutrientsForWeight = (values: NutrientValues, amount: number): NutrientValues =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [
    key, value === null ? null : new Prisma.Decimal(value).mul(amount).div(100).toNumber(),
  ])) as NutrientValues;
