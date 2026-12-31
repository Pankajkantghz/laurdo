import { suggestedRecipes } from "./suggested-recipes.ts";

export const suggestedRecipeKey = (name: string) =>
  `suggested-${name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export const quickRecipePath = (key: string, meal: string) =>
  `/nutrition/quick-recipes/${encodeURIComponent(key)}?meal=${encodeURIComponent(meal)}`;

export const savedRecipeKey = (id: string) => `saved-${id}`;

export function suggestedRecipeForKey(key: string) {
  return suggestedRecipes.find(recipe => suggestedRecipeKey(recipe.name) === key);
}

export function savedRecipeId(key: string) {
  return /^saved-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(key)?.[1] ?? null;
}
