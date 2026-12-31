import test from "node:test";
import assert from "node:assert/strict";
import { nutritionStatementCsv } from "../src/features/nutrition/nutrition-statement-data.ts";

test("nutrition CSV contains period, daily totals and food details with safe cells", () => {
  const nutrients = { calories: 123.45678, protein: 8, carbs: 12, fat: 3, fibre: 2 };
  const csv = nutritionStatementCsv({
    from: "2026-12-01", to: "2026-12-31",
    summary: { ...nutrients, waterMl: 250 },
    days: [{ ...nutrients, date: "2026-12-31", waterMl: 250, missingNutrients: ["fibre"] }],
    foods: [{ ...nutrients, date: "2026-12-31", category: "Breakfast", name: '=SUM("a,b")', missingNutrients: [] }],
  });
  assert.match(csv, /Period,2026-12-01,2026-12-31/);
  assert.match(csv, /Logged days,1/);
  assert.match(csv, /DAILY TOTALS/);
  assert.match(csv, /2026-12-31,123.4568,8,12,3,2,250,fibre/);
  assert.match(csv, /FOOD DETAIL/);
  assert.ok(csv.includes('"""') === false);
  assert.ok(csv.includes(`"'=SUM(""a,b"")"`));
  assert.ok(csv.endsWith("\r\n"));
});
