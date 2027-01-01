import { z } from "zod";

export const routePointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timestamp: z.number().int().positive(),
  accuracy: z.number().min(0).max(50),
  altitude: z.number().finite().nullable(),
  speedKmh: z.number().min(0).max(108).optional(),
  segment: z.number().int().min(0).max(10000),
});
export type TrackedPoint = z.infer<typeof routePointSchema>;
export function distanceMeters(a: TrackedPoint, b: TrackedPoint) {
  const rad = (n: number) => n * Math.PI / 180;
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function validateTrack(points: TrackedPoint[], maxMetersPerSecond = 12) {
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const seconds = (b.timestamp - a.timestamp) / 1000;
    if (seconds <= 0 || b.segment < a.segment) return null;
    if (b.segment !== a.segment) continue;
    const step = distanceMeters(a, b);
    if (seconds > 60 || step / seconds > maxMetersPerSecond || step < 3) return null;
    distance += step;
  }
  return distance / 1000;
}
