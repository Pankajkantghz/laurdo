import assert from "node:assert/strict";
import test from "node:test";
import { quickRecipePath, savedRecipeId, savedRecipeKey, suggestedRecipeForKey, suggestedRecipeKey } from "../src/features/nutrition/quick-recipe-routes.ts";
import { suggestedRecipes } from "../src/features/nutrition/suggested-recipes.ts";
import { resolvePath } from "../src/lib/routes.ts";

test("suggested recipes have unique, resolvable canonical URLs", () => {
  const keys = suggestedRecipes.map(recipe => suggestedRecipeKey(recipe.name));
  assert.equal(new Set(keys).size, keys.length);
  for (const recipe of suggestedRecipes) {
    const key = suggestedRecipeKey(recipe.name);
    assert.equal(suggestedRecipeForKey(key), recipe);
    const path = quickRecipePath(key, "Pre workout");
    assert.equal(path, `/nutrition/quick-recipes/${key}?meal=Pre%20workout`);
    assert.equal(resolvePath(path.split("?")[0]), path.split("?")[0]);
  }
  assert.equal(suggestedRecipeForKey("suggested-unknown"), undefined);
});

test("saved recipe URLs retain their ID and reject invalid identifiers", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  assert.equal(savedRecipeId(savedRecipeKey(id)), id);
  assert.equal(savedRecipeId("saved-not-an-id"), null);
  assert.equal(savedRecipeId("suggested-besan-chilla"), null);
});
