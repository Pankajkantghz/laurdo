import test from "node:test";
import assert from "node:assert/strict";
import { nutritionProgress } from "../src/features/nutrition/nutrition-progress.ts";

test("nutrition progress stays within the track", () => {
  assert.equal(nutritionProgress(25, 100), 25);
  assert.equal(nutritionProgress(100, 100), 100);
  assert.equal(nutritionProgress(150, 100), 100);
  assert.equal(nutritionProgress(-5, 100), 0);
});

test("missing and invalid nutrition targets produce an empty track", () => {
  for (const target of [undefined, null, 0, -1, NaN, Infinity]) assert.equal(nutritionProgress(10, target), 0);
  for (const value of [undefined, null, NaN, Infinity]) assert.equal(nutritionProgress(value, 100), 0);
});
