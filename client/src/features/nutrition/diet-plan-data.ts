import type { RecipeDraft } from "./suggested-recipes";
export const mealNames = ["Breakfast", "Lunch", "Snacks", "Dinner"] as const;
export type PlanMeal = typeof mealNames[number];
export type DietPlan = Record<PlanMeal, string>;
export const blankPlan: DietPlan = { Breakfast: "", Lunch: "", Snacks: "", Dinner: "" };
export const mealColors: Record<PlanMeal, string> = { Breakfast: "bg-lavender", Lunch: "bg-butter", Snacks: "bg-blush", Dinner: "bg-mint" };
const grams = (foodId: string, quantity: number, original: string) => ({ foodId, quantity, original, servingId: "g" });
export const sampleMeals: Record<PlanMeal, RecipeDraft> = {
  Breakfast: { name: "Sample breakfast", servings: 1, instructions: [], ingredients: [grams("173944", 118, "118 g banana"), grams("173424", 50, "50 g hard-boiled egg"), grams("171265", 200, "200 g whole milk")] },
  Lunch: { name: "Sample lunch", servings: 1, instructions: [], ingredients: [grams("171844", 136, "136 g roti"), grams("172421", 200, "200 g cooked lentils"), grams("169753", 158, "158 g cooked rice"), grams("171265", 200, "200 g whole milk")] },
  Snacks: { name: "Sample snacks", servings: 1, instructions: [], ingredients: [grams("171265", 200, "200 g whole milk"), grams("173424", 50, "50 g hard-boiled egg")] },
  Dinner: { name: "Sample dinner", servings: 1, instructions: [], ingredients: [grams("174288", 60, "60 g chickpea flour"), grams("170000", 30, "30 g onion"), grams("171844", 136, "136 g roti"), grams("172421", 100, "100 g cooked lentils")] },
};

type Portion = [id: string, grams: number, label: string, kcalPer100g: number];
type PlanDefinition = { id: string; name: string; description: string; color: string; target?: number; portions: Record<PlanMeal, Portion[]> };
const egg: Portion = ["173424", 50, "hard-boiled egg", 155];
const milk: Portion = ["171265", 200, "whole milk", 61];
const chicken: Portion = ["171477", 150, "roasted chicken breast", 165];
const salmon: Portion = ["175168", 150, "cooked salmon", 206];
const spinach: Portion = ["168463", 100, "cooked spinach", 23];
const paneer: Portion = ["2705740", 100, "paneer", 299];
const rice: Portion = ["169753", 180, "cooked rice", 130];
const lentils: Portion = ["172421", 180, "cooked lentils", 116];
const yogurt: Portion = ["171284", 150, "whole milk yogurt", 61];
const banana: Portion = ["173944", 118, "banana", 89];
const almonds: Portion = ["170567", 30, "almonds", 579];
const walnuts: Portion = ["170187", 20, "walnuts", 654];
const butter: Portion = ["174294", 32, "peanut butter", 588];
const cheese: Portion = ["328637", 30, "cheddar", 408];
const oil: Portion = ["171413", 10, "olive oil", 884];
const oats: Portion = ["171675", 200, "cooked oats", 71];
const definitions: PlanDefinition[] = [
  { id: "keto", name: "Keto", description: "Lower carb, higher fat", color: "bg-lavender", target: 2054, portions: { Breakfast: [egg, cheese, oil], Lunch: [chicken, spinach, oil], Snacks: [almonds, walnuts], Dinner: [salmon, spinach, oil] } },
  { id: "bulk", name: "Bulk", description: "Higher energy and protein", color: "bg-butter", target: 3314, portions: { Breakfast: [oats, milk, banana, butter], Lunch: [rice, chicken, lentils], Snacks: [yogurt, almonds, banana], Dinner: [paneer, rice, lentils] } },
  { id: "2500", name: "2500 kcal", description: "Balanced day", color: "bg-blush", target: 2500, portions: { Breakfast: [oats, milk, banana, egg], Lunch: [rice, chicken, lentils], Snacks: [almonds, yogurt, banana], Dinner: [paneer, spinach, lentils] } },
  { id: "3000", name: "3000 kcal", description: "Higher energy day", color: "bg-mint", target: 3000, portions: { Breakfast: [oats, milk, banana, egg], Lunch: [rice, chicken, lentils], Snacks: [almonds, yogurt, butter], Dinner: [paneer, spinach, rice] } },
];
export const suggestedPlans = definitions.map(plan => {
  const total = Object.values(plan.portions).flat().reduce((sum, [, grams, , kcal]) => sum + grams * kcal / 100, 0);
  const scale = plan.target ? plan.target / total : 1;
  const makeMeal = (meal: PlanMeal): RecipeDraft => ({
    name: `${plan.name} ${meal}`, servings: 1, instructions: [],
    ingredients: plan.portions[meal].map(([foodId, grams, label]) => {
      const quantity = Math.round(grams * scale);
      return { foodId, quantity, servingId: "g", original: `${quantity} g ${label}` };
    }),
  });
  const meals: Record<PlanMeal, RecipeDraft> = { Breakfast: makeMeal("Breakfast"), Lunch: makeMeal("Lunch"), Snacks: makeMeal("Snacks"), Dinner: makeMeal("Dinner") };
  return { id: plan.id, name: plan.name, description: plan.description, color: plan.color, meals };
});
