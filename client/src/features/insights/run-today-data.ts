import { haversineMeters } from "../run-tracker/gps-utils";
import type { RoutePoint } from "../run-tracker/types";
import { shiftDay, shiftMonth } from "./workout-analytics-data";

export type RunPeriod = "1M" | "6M" | "1Y" | "All time";
export function runPeriodStart(until: string, range: RunPeriod) {
  if (range === "1M") return until.slice(0, 7) + "-01";
  if (range === "6M") return shiftMonth(until, -5);
  if (range === "1Y") return until.slice(0, 4) + "-01-01";
  return "0000-01-01";
}

export function monthDays(until: string) {
  const start = until.slice(0, 7) + "-01";
  const last = shiftDay(shiftMonth(start, 1), -1);
  return Array.from({ length: Number(last.slice(-2)) }, (_, i) => shiftDay(start, i));
}

// Convert a user-set weekly distance goal to a full calendar-period estimate.
export function estimatedPeriodGoal(until: string, range: RunPeriod, weeklyGoal?: number) {
  if (!weeklyGoal || !Number.isFinite(weeklyGoal) || weeklyGoal <= 0 || range === "All time") return undefined;
  const start = runPeriodStart(until, range);
  const end = range === "1Y" ? `${Number(until.slice(0, 4)) + 1}-01-01` : shiftMonth(until, 1);
  const days = (Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z")) / 86400000;
  return weeklyGoal * days / 7;
}

export type RunSplit = { distanceKm: number; seconds: number; pace: number; endKm: number };
export type RunChartPoint = { km: number; value: number; segment: number };
type Leg = { from: number; to: number; seconds: number; segment: number };

function routeLegs(points: RoutePoint[]): Leg[] {
  let km = 0;
  const legs: Leg[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const seconds = (b.timestamp - a.timestamp) / 1000;
    if (a.segment !== b.segment || seconds <= 0 || seconds > 60) continue;
    const distance = haversineMeters(a, b) / 1000;
    if (!Number.isFinite(distance) || distance <= 0) continue;
    legs.push({ from: km, to: km + distance, seconds, segment: b.segment });
    km += distance;
  }
  return legs;
}

// Interpolate at kilometre boundaries so the final partial split is retained.
export function runSplits(points: RoutePoint[]): RunSplit[] {
  const legs = routeLegs(points);
  const splits: RunSplit[] = [];
  let start = 0, seconds = 0, end = 0;
  for (const leg of legs) {
    let cursor = leg.from;
    while (cursor < leg.to - 1e-9) {
      const boundary = start + 1;
      const next = Math.min(leg.to, boundary);
      seconds += leg.seconds * (next - cursor) / (leg.to - leg.from);
      cursor = next;
      end = next;
      if (end >= boundary - 1e-9) {
        splits.push({ distanceKm: 1, seconds, pace: seconds, endKm: boundary });
        start = boundary;
        seconds = 0;
      }
    }
  }
  if (end - start >= 0.005 && seconds > 0) {
    const distanceKm = end - start;
    splits.push({ distanceKm, seconds, pace: seconds / distanceKm, endKm: end });
  }
  return splits;
}

// Distance-window pace reduces GPS jitter. Pauses are never joined.
export function runPaceSeries(points: RoutePoint[]): RunChartPoint[] {
  const legs = routeLegs(points);
  const result: RunChartPoint[] = [];
  let window: Leg[] = [];
  let lastSegment: number | undefined;
  for (const leg of legs) {
    if (leg.segment !== lastSegment) { window = []; lastSegment = leg.segment; }
    window.push(leg);
    while (window.length > 1 && leg.to - window[0].to >= 0.15) window.shift();
    const distance = leg.to - window[0].from;
    const seconds = window.reduce((sum, item) => sum + item.seconds, 0);
    if (distance >= 0.05 && seconds / distance >= 120 && seconds / distance <= 1800)
      result.push({ km: leg.to, value: seconds / distance, segment: leg.segment });
  }
  return thinSeries(result);
}

export function runElevationSeries(points: RoutePoint[]): RunChartPoint[] {
  let km = 0;
  let section = 0;
  let previousHasAltitude = false;
  const result: RunChartPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], previous = points[i - 1];
    if (previous && previous.segment === p.segment) {
      const seconds = (p.timestamp - previous.timestamp) / 1000;
      const distance = haversineMeters(previous, p) / 1000;
      if (seconds > 0 && seconds <= 60 && Number.isFinite(distance)) km += distance;
    }
    if (previous && previous.segment !== p.segment) section++;
    if (p.altitude != null && Number.isFinite(p.altitude)) {
      if (!previousHasAltitude) section++;
      result.push({ km, value: p.altitude, segment: section });
      previousHasAltitude = true;
    } else previousHasAltitude = false;
  }
  return thinSeries(result);
}

function thinSeries(points: RunChartPoint[]): RunChartPoint[] {
  if (points.length <= 160) return points;
  const stride = Math.ceil(points.length / 160);
  return points.filter((point, index) => index % stride === 0 || index === points.length - 1 ||
    points[index - 1]?.segment !== point.segment || points[index + 1]?.segment !== point.segment);
}

// Riegel's formula estimates equivalent performance at another distance.
export function predictedSeconds(distanceKm: number, seconds: number, targetKm: number) {
  if (!(distanceKm > 0 && seconds > 0 && targetKm > 0)) return null;
  const result = seconds * Math.pow(targetKm / distanceKm, 1.06);
  return Number.isFinite(result) ? result : null;
}
