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
export type RunActivityDetails = {
  title: string; description?: string; activityTag?: string; effort?: number; privateNotes?: string; gear?: string;
};
export type TrackerPlan = {
  plannedWorkoutId?: string;
  goalKm?: number;
  planTitle?: string;
  activityVariant?: string;
};
export type RunDraft = TrackerPlan & {
  trackingId: string;
  startedAt: number;
  endedAt?: number;
  activeMs: number;
  maxSpeedKmh?: number | null;
  points: RoutePoint[];
  segment: number;
  state: "paused" | "finished";
};
