import type { RoutePoint } from "./types";

const radians = (degrees: number) => degrees * Math.PI / 180;
export function haversineMeters(a: Pick<RoutePoint, "latitude" | "longitude">, b: Pick<RoutePoint, "latitude" | "longitude">) {
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export type SpeedSample = Pick<RoutePoint, "latitude" | "longitude" | "timestamp" | "accuracy"> & { speed: number | null };

// GPS speed is in metres per second. A short window reduces jitter in both
// device readings and the position-based fallback.
export function currentSpeedKmh(samples: SpeedSample[], maxMetersPerSecond = 12): number | null {
  const latest = samples.at(-1);
  if (!latest) return null;
  const window = samples.filter(s => s.timestamp <= latest.timestamp && latest.timestamp - s.timestamp <= 6000);
  const speeds = window.flatMap(s => s.speed != null && Number.isFinite(s.speed) && s.speed >= 0 && s.speed <= maxMetersPerSecond ? [s.speed] : []);
  if (speeds.length) {
    speeds.sort((a, b) => a - b);
    const middle = Math.floor(speeds.length / 2);
    return (speeds.length % 2 ? speeds[middle] : (speeds[middle - 1] + speeds[middle]) / 2) * 3.6;
  }
  const first = window.find(s => latest.timestamp - s.timestamp >= 2000);
  if (!first) return null;
  const seconds = (latest.timestamp - first.timestamp) / 1000;
  const distance = haversineMeters(first, latest);
  if (distance / seconds > maxMetersPerSecond) return null;
  return distance < 3 ? 0 : distance / seconds * 3.6;
}
export function averageSpeedKmh(distanceKm: number, activeMs: number) {
  return activeMs > 0 && distanceKm > 0 ? distanceKm * 3_600_000 / activeMs : null;
}

export function peakSpeedKmh(peak: number | null, reading: number | null, maxMetersPerSecond = 12) {
  if (reading == null || !Number.isFinite(reading) || reading < 0 || reading > maxMetersPerSecond * 3.6) return peak;
  return peak == null ? reading : Math.max(peak, reading);
}

export function classifyPoint(previous: RoutePoint | undefined, point: RoutePoint, maxMetersPerSecond = 12): "accept" | "reject" | "new-segment" {
  if (!Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) || !Number.isFinite(point.timestamp) ||
      !Number.isFinite(point.accuracy) || Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180 ||
      point.accuracy < 0 || point.accuracy > 50) return "reject";
  if (!previous || previous.segment !== point.segment) return "accept";
  const seconds = (point.timestamp - previous.timestamp) / 1000;
  if (seconds <= 0) return "reject";
  if (seconds > 60) return "new-segment";
  const distance = haversineMeters(previous, point);
  if (distance / seconds > maxMetersPerSecond || distance < 3) return "reject";
  return "accept";
}
export function routeStats(points: RoutePoint[]) {
  let distanceM = 0;
  let elevationM = 0;
  let altitudeAvailable = false;
  let altitudeAnchor: number | null = null;
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (!previous || previous.segment !== point.segment) altitudeAnchor = null;
    if (previous && previous.segment === point.segment) distanceM += haversineMeters(previous, point);
    if (point.altitude == null || !Number.isFinite(point.altitude)) return;
    altitudeAvailable = true;
    if (altitudeAnchor == null) { altitudeAnchor = point.altitude; return; }
    const change = point.altitude - altitudeAnchor;
    if (Math.abs(change) >= 3 && Math.abs(change) <= 30) {
      if (change > 0) elevationM += change;
      altitudeAnchor = point.altitude;
    } else if (Math.abs(change) > 30) altitudeAnchor = point.altitude;
  });
  return { distanceKm: distanceM / 1000, elevationM: altitudeAvailable ? elevationM : null };
}
export function clockText(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(s / 3600);
  return (hours ? String(hours) + ":" : "") + String(Math.floor(s / 60) % 60).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}
export function paceText(seconds: number, km: number, distanceUnitKm = 1) {
  if (seconds <= 0 || km <= 0) return "—";
  const pace = seconds / km * distanceUnitKm;
  return Number.isFinite(pace) ? clockText(Math.round(pace)) : "—";
}

export function runDistanceText(km: number) {
  return km.toFixed(km > 0 && km < 0.01 ? 3 : 2);
}

export function kilometreSplits(points: RoutePoint[]) {
  const splits: number[] = [];
  let covered = 0;
  let splitStart = 0;
  let movingSeconds = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (a.segment !== b.segment) continue;
    const distance = haversineMeters(a, b);
    const duration = (b.timestamp - a.timestamp) / 1000;
    if (distance <= 0 || duration <= 0) continue;
    let used = 0;
    while (covered + distance - used >= (splits.length + 1) * 1000) {
      const remaining = (splits.length + 1) * 1000 - covered;
      used += remaining;
      movingSeconds += duration * remaining / distance;
      covered += remaining;
      splits.push(movingSeconds - splitStart);
      splitStart = movingSeconds;
    }
    movingSeconds += duration * (distance - used) / distance;
    covered += distance - used;
  }
  return splits;
}

// Keep elapsed time on the x-axis, with breaks across pauses and GPS gaps.
export function routeSpeeds(points: RoutePoint[], maxMetersPerSecond = 12) {
  const readings: { seconds: number; kmh: number; start: boolean; estimated: boolean }[] = [];
  let samples: SpeedSample[] = [];
  let start = true;
  for (const [i, point] of points.entries()) {
    const previous = points[i - 1];
    if (previous && (previous.segment !== point.segment || point.timestamp - previous.timestamp > 6000)) {
      samples = [];
      start = true;
    }
    samples = samples.filter(s => point.timestamp - s.timestamp <= 6000);
    samples.push({ ...point, speed: null });
    const kmh = point.speedKmh ?? currentSpeedKmh(samples, maxMetersPerSecond);
    if (kmh == null || !Number.isFinite(kmh) || kmh < 0 || kmh > maxMetersPerSecond * 3.6) {
      start = true;
      continue;
    }
    readings.push({ seconds: (point.timestamp - points[0].timestamp) / 1000, kmh, start, estimated: point.speedKmh == null });
    start = false;
  }
  return readings;
}

export function estimateRoutePeakKmh(points: RoutePoint[], maxMetersPerSecond = 12) {
  return routeSpeeds(points, maxMetersPerSecond).reduce<number | null>((peak, reading) => peakSpeedKmh(peak, reading.kmh, maxMetersPerSecond), null);
}
