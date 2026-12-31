import test from "node:test";
import assert from "node:assert/strict";
import { macroProgressColor } from "../src/features/nutrition/progress-colors.ts";

test("macro bar colors follow progress thresholds", () => {
  assert.equal(macroProgressColor(24.9), "#e85d5d");
  assert.equal(macroProgressColor(25), "#ffd043");
  assert.equal(macroProgressColor(50), "#4bd37b");
  assert.equal(macroProgressColor(100), "#42b6f6");
  assert.equal(macroProgressColor(140), "#42b6f6");
});
