import test from "node:test";
import assert from "node:assert/strict";
import { runSplits, runPaceSeries, runElevationSeries, predictedSeconds } from "../src/features/insights/run-today-data.ts";

const point = (km, seconds, segment = 0, altitude = null) => ({
  latitude: km * 1000 / 6371000 * 180 / Math.PI,
  longitude: 0, timestamp: 1000000 + seconds * 1000, accuracy: 5, segment, altitude,
});
const leg = (startKm, endKm, startSeconds, segment = 0) => {
  const count = Math.ceil((endKm - startKm) / .1);
  return Array.from({ length: count + 1 }, (_, i) =>
    point(startKm + (endKm - startKm) * i / count, startSeconds + (endKm - startKm) * i / count * 300, segment));
};
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, `${actual} ≈ ${expected}`);

test("interpolates kilometre splits and retains the final partial", () => {
  const splits = runSplits(leg(0, 1.5, 0));
  assert.equal(splits.length, 2);
  close(splits[0].seconds, 300);
  close(splits[1].distanceKm, .5);
  close(splits[1].pace, 300);
});

test("does not count pauses or distance between segments", () => {
  const points = [...leg(0, .5, 0), ...leg(3, 3.5, 400, 1)];
  const splits = runSplits(points);
  assert.equal(splits.length, 1);
  close(splits[0].distanceKm, 1);
  close(splits[0].seconds, 300);
  assert.deepEqual([...new Set(runPaceSeries(points).map(p => p.segment))], [0, 1]);
});

test("keeps missing elevation out of the series", () => {
  const series = runElevationSeries([point(0, 0, 0, 200), point(.1, 30, 0, null), point(.2, 60, 0, 205)]);
  assert.equal(series.length, 2);
  close(series[1].km, .2);
  assert.deepEqual(runElevationSeries([]), []);
});

test("predictions are based on the recorded distance and duration", () => {
  close(predictedSeconds(5, 1500, 5), 1500);
  assert.ok(predictedSeconds(5, 1500, 10) > 3000);
  assert.equal(predictedSeconds(0, 1500, 5), null);
});

import { runPeriodStart, monthDays, estimatedPeriodGoal } from "../src/features/insights/run-today-data.ts";

test("uses calendar periods through the selected date", () => {
  assert.equal(runPeriodStart("2026-12-31", "1M"), "2026-12-01");
  assert.equal(runPeriodStart("2026-12-31", "6M"), "2026-07-01");
  assert.equal(runPeriodStart("2027-01-10", "6M"), "2026-08-01");
  assert.equal(runPeriodStart("2026-12-31", "1Y"), "2026-01-01");
  assert.equal(runPeriodStart("2026-12-31", "All time"), "0000-01-01");
});

test("calendar and goal estimates respect leap years and unset goals", () => {
  assert.equal(monthDays("2028-02-12").length, 29);
  assert.equal(estimatedPeriodGoal("2028-02-12", "1M", 7), 29);
  assert.equal(estimatedPeriodGoal("2028-02-12", "1Y", 7), 366);
  assert.equal(estimatedPeriodGoal("2028-02-12", "All time", 7), undefined);
  assert.equal(estimatedPeriodGoal("2028-02-12", "1M"), undefined);
});
