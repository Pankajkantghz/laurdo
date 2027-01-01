import { describe, expect, it } from "vitest";
import { classifyPoint, haversineMeters, kilometreSplits, routeStats } from "../../client/src/features/run-tracker/gps-utils";
import type { RoutePoint } from "../../client/src/features/run-tracker/types";
import { routePointSchema, validateTrack } from "../src/features/runs/run-tracking";

const point = (longitude: number, timestamp: number, segment = 0, altitude: number | null = null): RoutePoint =>
  ({ latitude: 0, longitude, timestamp, accuracy: 5, altitude, segment });

describe("GPS tracking", () => {
  it("keeps speed on saved route points and rejects implausible speeds", () => {
    const fix = { ...point(0, 1000), speedKmh: 10.8 };
    expect(routePointSchema.parse(fix)).toEqual(fix);
    expect(routePointSchema.safeParse({ ...fix, speedKmh: 120 }).success).toBe(false);
  });
  it("calculates distance and agrees with server validation", () => {
    const points = [point(0, 1000), point(.0001, 3000), point(.0002, 5000)];
    expect(haversineMeters(points[0], points[1])).toBeCloseTo(11.1195, 3);
    expect(validateTrack(points)).toBeCloseTo(routeStats(points).distanceKm, 8);
  });
  it("uses cycling speed limits without relaxing running limits", () => {
    const points = [point(0, 1000), point(.0003, 3000)];
    expect(classifyPoint(points[0], points[1])).toBe("reject");
    expect(validateTrack(points)).toBeNull();
    expect(classifyPoint(points[0], points[1], 30)).toBe("accept");
    expect(validateTrack(points, 30)).toBeCloseTo(routeStats(points).distanceKm);
  });
  it("rejects inaccurate, stationary, stale and impossible fixes", () => {
    const a = point(0, 1000);
    expect(classifyPoint(a, { ...point(.0001, 3000), accuracy: 80 })).toBe("reject");
    expect(classifyPoint(a, point(0, 3000))).toBe("reject");
    expect(classifyPoint(a, point(.0001, 900))).toBe("reject");
    expect(classifyPoint(a, point(1, 3000))).toBe("reject");
    expect(classifyPoint(a, point(.0001, 70000))).toBe("new-segment");
    expect(routePointSchema.safeParse({ ...a, latitude: 91 }).success).toBe(false);
    expect(validateTrack([a, point(1, 3000)])).toBeNull();
  });
  it("excludes paused movement and filters elevation noise", () => {
    const points = [point(0, 1000, 0, 100), point(.0001, 3000, 0, 104),
      point(1, 10000, 1, 200), point(1.0001, 12000, 1, 201)];
    expect(routeStats(points).distanceKm).toBeCloseTo(.022239, 5);
    expect(routeStats(points).elevationM).toBe(4);
    expect(validateTrack(points)).toBeCloseTo(routeStats(points).distanceKm);
  });
  it("interpolates kilometre splits without counting pauses", () => {
    const points = [point(0, 1000), point(.009, 301000), point(1, 901000, 1), point(1.009, 1201000, 1)];
    const splits = kilometreSplits(points);
    expect(splits).toHaveLength(2);
    expect(splits[0]).toBeGreaterThan(290);
    expect(splits[1]).toBeLessThan(310);
  });
});
