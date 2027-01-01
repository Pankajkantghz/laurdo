import { distanceMeters, type TrackedPoint } from "./run-tracking.js";

export const effortDistancesKm = [0.4, 0.5, 1, 1.609344, 2, 3.218688, 5, 10, 20];

type Sample = { km: number; seconds: number };
export type RunInsightMetrics = {
  id: string;
  splits: { km: number; seconds: number }[];
  efforts: { distanceKm: number; seconds: number }[];
  maxAltitudeM: number | null;
};

// Interpolate between recorded GPS points. Never bridge a pause or a GPS gap.
export function calculateRunInsightMetrics(id: string, points: TrackedPoint[]): RunInsightMetrics {
  const segments: Sample[][] = [];
  let km = 0, seconds = 0;
  let lastAcceptedIndex = -1;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dt = (b.timestamp - a.timestamp) / 1000;
    if (a.segment !== b.segment || dt <= 0 || dt > 60) continue;
    const distance = distanceMeters(a, b) / 1000;
    if (!Number.isFinite(distance) || distance <= 0) continue;
    if (i - 1 !== lastAcceptedIndex) {
      segments.push([{ km, seconds }]);
    }
    km += distance;
    seconds += dt;
    segments.at(-1)!.push({ km, seconds });
    lastAcceptedIndex = i;
  }
  const timeAt = (samples: Sample[], target: number) => {
    if (target <= samples[0].km) return samples[0].seconds;
    if (target >= samples.at(-1)!.km) return samples.at(-1)!.seconds;
    let lo = 0, hi = samples.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].km <= target) lo = mid;
      else hi = mid;
    }
    const a = samples[lo], b = samples[hi];
    return a.seconds + (b.seconds - a.seconds) * (target - a.km) / (b.km - a.km);
  };
  const splits: RunInsightMetrics["splits"] = [];
  // Moving time across segments, with pauses excluded.
  let splitStart = 0;
  for (let end = 1; end <= Math.floor(km + 1e-8); end++) {
    const segment = segments.find(s => s[0].km <= end + 1e-8 && s.at(-1)!.km >= end - 1e-8);
    if (!segment) continue;
    const at = timeAt(segment, end);
    if (splits.length < 5) splits.push({ km: end, seconds: at - splitStart });
    splitStart = at;
    if (splits.length >= 5) break;
  }
  const efforts = effortDistancesKm.flatMap(distanceKm => {
    let best = Infinity;
    for (const segment of segments) {
      const first = segment[0].km, last = segment.at(-1)!.km;
      if (last - first < distanceKm - 1e-8) continue;
      // A minimum occurs at a sample boundary at either end of the window.
      for (const sample of segment) {
        if (sample.km + distanceKm <= last + 1e-8) best = Math.min(best, timeAt(segment, sample.km + distanceKm) - sample.seconds);
        if (sample.km - distanceKm >= first - 1e-8) best = Math.min(best, sample.seconds - timeAt(segment, sample.km - distanceKm));
      }
    }
    return Number.isFinite(best) && best > 0 ? [{ distanceKm, seconds: best }] : [];
  });
  const maxAltitudeM = points.reduce<number | null>((max, point) => point.altitude == null || !Number.isFinite(point.altitude) ? max : Math.max(max ?? point.altitude, point.altitude), null);
  return { id, splits, efforts, maxAltitudeM };
}
