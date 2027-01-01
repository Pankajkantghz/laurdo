import test from "node:test";
import assert from "node:assert/strict";
import { routeSpeeds, averageSpeedKmh, estimateRoutePeakKmh, currentSpeedKmh, peakSpeedKmh } from "../src/features/run-tracker/gps-utils.ts";

const sample = (timestamp, latitude = 0, speed = null) => ({ timestamp, latitude, longitude: 0, accuracy: 5, speed });

test("converts GPS speed to km/h and smooths spikes", () => {
  assert.equal(currentSpeedKmh([sample(1000, 0, 3), sample(2000, 0, 3), sample(3000, 0, 10)]), 10.8);
});

test("estimates speed from recent positions when GPS speed is unavailable", () => {
  const speed = currentSpeedKmh([sample(1000), sample(4000, 0.0001)]);
  assert.ok(speed > 13 && speed < 14);
});

test("handles missing, stationary and implausible readings", () => {
  assert.equal(currentSpeedKmh([]), null);
  assert.equal(currentSpeedKmh([sample(1000)]), null);
  assert.equal(currentSpeedKmh([sample(1000), sample(4000)]), 0);
  assert.equal(currentSpeedKmh([sample(1000), sample(4000, 1)]), null);
});

test("average speed uses active milliseconds and excludes pause time", () => {
  assert.equal(averageSpeedKmh(5, 1_800_000), 10);
  assert.equal(averageSpeedKmh(0.01, 2_500), 14.4);
  assert.equal(averageSpeedKmh(0, 1000), null);
  assert.equal(averageSpeedKmh(1, 0), null);
});

test("peak survives a pause and draft recovery, ignoring invalid readings", () => {
  const maxSpeedKmh = [9, 16, 11, null].reduce((peak, reading) => peakSpeedKmh(peak, reading), null);
  const draft = JSON.parse(JSON.stringify({ maxSpeedKmh }));
  assert.equal([10, NaN, 80, null].reduce((peak, reading) => peakSpeedKmh(peak, reading), draft.maxSpeedKmh), 16);
  assert.equal(peakSpeedKmh(draft.maxSpeedKmh, 18), 18);
  assert.equal(peakSpeedKmh(null, null), null);
  assert.equal(peakSpeedKmh(null, 0), 0);
});

test("saved route peak ignores pauses, gaps and impossible jumps", () => {
  const point = (time, lat, segment) => ({ ...sample(time, lat), segment });
  const route = [point(0, 0, 0), point(4000, .0001, 0), point(6000, .0003, 1)];
  assert.ok(Math.abs(estimateRoutePeakKmh(route) - 10.008) < .01);
  assert.equal(estimateRoutePeakKmh([route[1], route[2]]), null);
  assert.equal(estimateRoutePeakKmh([route[0], point(8000, .0002, 0)]), null);
  assert.equal(estimateRoutePeakKmh([route[0], point(2000, 1, 0)]), null);
});

test("speed graph preserves live readings, elapsed time, pauses and signal gaps", () => {
  const point = (timestamp, segment, speedKmh) => ({ ...sample(timestamp), segment, speedKmh });
  const readings = routeSpeeds([point(1000, 0, 0), point(3000, 0, 8), point(5000, 1, 7), point(15000, 1, 9)]);
  assert.deepEqual(readings.map(r => [r.seconds, r.kmh, r.start]), [[0, 0, true], [2, 8, false], [4, 7, true], [14, 9, true]]);
  assert.ok(readings.every(r => !r.estimated));
  assert.deepEqual(routeSpeeds([]), []);
  assert.deepEqual(routeSpeeds([point(1000, 0, 80)]), []);
});
