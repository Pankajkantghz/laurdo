import assert from "node:assert/strict";
import test from "node:test";
import { foodSearchPath, foodSearchBackground, mealFromFoodSearch } from "../src/features/nutrition/food-routes.ts";

test("food search uses one route with encoded context", () => {
  assert.equal(foodSearchPath("Breakfast", "meal"), "/nutrition/foods?meal=Breakfast");
  assert.equal(foodSearchPath("Diet plan · Lunch"), "/nutrition/foods?context=Diet%20plan%20%C2%B7%20Lunch");
});

test("nested searches return to the original page and retain the meal", () => {
  const origin = { pathname: "/nutrition", search: "?date=2026-12-31", key: "home" };
  const meal = { pathname: "/nutrition/foods", search: "?meal=Lunch", key: "meal", state: { searchBackground: origin } };
  const search = { pathname: "/nutrition/foods", search: "?context=Recipe", key: "search", state: { searchBackground: meal } };
  assert.equal(foodSearchBackground(search), origin);
  assert.equal(mealFromFoodSearch(search), "Lunch");
  assert.equal(mealFromFoodSearch(origin), null);
  assert.equal(foodSearchBackground(undefined), undefined);
});
