import test from "node:test";
import assert from "node:assert/strict";
import { calculateRunInsightMetrics } from "../src/features/runs/run-insight-metrics.js";

const point = (km: number, seconds: number, segment = 0) => ({
  latitude: km * 1000 / 6371000 * 180 / Math.PI, longitude: 0,
  timestamp: 1000000 + seconds * 1000, accuracy: 5, altitude: null, segment,
});
const leg = (start: number, end: number, offset: number, segment = 0) =>
  Array.from({ length: Math.round((end - start) * 10) + 1 }, (_, i) => point(start + i / 10, offset + i * 30, segment));

test("GPS splits and efforts use interpolated moving time", () => {
  const result = calculateRunInsightMetrics("a", leg(0, 2, 0));
  assert.equal(result.splits.length, 2);
  assert.ok(Math.abs(result.splits[0].seconds - 300) < .001);
  assert.ok(Math.abs(result.splits[1].seconds - 300) < .001);
  assert.ok(Math.abs(result.efforts.find(item => item.distanceKm === .4)!.seconds - 120) < .001);
  assert.ok(Math.abs(result.efforts.find(item => item.distanceKm === .5)!.seconds - 150) < .001);
  assert.ok(Math.abs(result.efforts.find(item => item.distanceKm === 1)!.seconds - 300) < .001);
  assert.ok(Math.abs(result.efforts.find(item => item.distanceKm === 2)!.seconds - 600) < .001);
});

test("best efforts do not cross pauses or GPS gaps", () => {
  const route = [...leg(0, .5, 0), ...leg(1, 1.5, 500, 1)];
  const result = calculateRunInsightMetrics("b", route);
  assert.equal(result.splits.length, 1);
  assert.equal(result.efforts.some(item => item.distanceKm === 1), false);
  assert.ok(result.efforts.some(item => item.distanceKm === .4));
});

test("20 km cycling effort uses recorded moving time", () => {
  const result = calculateRunInsightMetrics("ride", leg(0, 20, 0));
  assert.ok(Math.abs(result.efforts.find(item => item.distanceKm === 20)!.seconds - 6000) < .001);
  const interrupted = calculateRunInsightMetrics("interrupted", [
    ...leg(0, 10, 0), ...leg(10, 20, 4000, 1),
  ]);
  assert.equal(interrupted.efforts.some(item => item.distanceKm === 20), false);
});

test("highest hiking point comes from recorded altitude samples", () => {
  const route = leg(0, 1, 0).map((sample, index) => ({ ...sample, altitude: index === 5 ? 1240 : 820 }));
  assert.equal(calculateRunInsightMetrics("hike", route).maxAltitudeM, 1240);
  assert.equal(calculateRunInsightMetrics("no-altitude", leg(0, 1, 0)).maxAltitudeM, null);
});
