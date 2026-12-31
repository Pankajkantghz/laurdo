import test from "node:test";
import assert from "node:assert/strict";
import { trainingStatementCsv } from "../src/features/insights/training-statement-data.ts";
import { resolvePath } from "../src/lib/routes.ts";

test("statement route is directly accessible", () => {
  assert.equal(resolvePath("/insights/gym/statement"), "/insights/gym/statement");
});

test("CSV includes summary, per-set details and daily totals with safe names", () => {
  const csv = trainingStatementCsv({
    from: "2026-12-30", to: "2026-12-31",
    summary: { trainingDays: 1, totalSets: 1, totalVolume: 400 },
    rows: [{ date: "2026-12-31", exercise: '=SUM(1,2)', muscle: "Chest", set: 1, reps: 8, seconds: null, weight: 50, volume: 400, bodyweight: false }],
    dayTotals: [{ date: "2026-12-31", sets: 1, volume: 400 }],
  });
  assert.match(csv, /Total volume \(kg\),400/);
  assert.ok(csv.includes('"\'=SUM(1,2)"'));
  assert.match(csv, /DAY TOTALS\r\nDate,Sets,Volume \(kg\)\r\n2026-12-31,1,400/);
});
