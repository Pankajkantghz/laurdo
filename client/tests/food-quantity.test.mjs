import test from "node:test";
import assert from "node:assert/strict";
import { stepFoodQuantity } from "../src/features/nutrition/food-quantity.ts";

test("ounce controls use half ounces and recover from tiny custom quantities", () => {
  assert.equal(stepFoodQuantity(1, "oz", -1, 28.349523125), 0.5);
  assert.equal(stepFoodQuantity(0.01, "oz", 1, 28.349523125), 0.5);
  assert.equal(stepFoodQuantity(0.01, "oz", -1, 28.349523125), 0.01);
  assert.equal(stepFoodQuantity(1.3, "oz", 1, 28.349523125), 1.5);
  assert.equal(stepFoodQuantity(1.3, "oz", -1, 28.349523125), 1);
});

test("metric controls respect the serving conversion and maximum amount", () => {
  assert.equal(stepFoodQuantity(100, "g", 1, 1), 101);
  assert.equal(stepFoodQuantity(1, "kg", 1, 1000), 1.1);
  assert.equal(stepFoodQuantity(5, "kg", 1, 1000), 5);
});
