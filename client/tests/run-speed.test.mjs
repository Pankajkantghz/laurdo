import test from "node:test";
import assert from "node:assert/strict";
import { currentSpeedKmh } from "../src/features/run-tracker/gps-utils.ts";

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
