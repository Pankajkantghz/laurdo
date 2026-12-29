export type RoutePoint = {
  latitude: number;
  longitude: number;
  timestamp: number;
  accuracy: number;
  altitude: number | null;
  speedKmh?: number;
  segment: number;
};
export type TrackerState = "ready" | "tracking" | "paused" | "finished";
export type RunDraft = {
  trackingId: string;
  startedAt: number;
  endedAt?: number;
  activeMs: number;
  maxSpeedKmh?: number | null;
  points: RoutePoint[];
  segment: number;
  state: "paused" | "finished";
};
