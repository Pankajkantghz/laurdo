export const activityTypes = [
  { id: "GYM", label: "Workout" },
  { id: "RUN", label: "Run" },
  { id: "WALK", label: "Walk" },
  { id: "CYCLING", label: "Cycling" },
  { id: "HIKING", label: "Hiking" },
  { id: "SKATING", label: "Skating" },
  { id: "SWIMMING", label: "Swimming" },
  { id: "ROWING", label: "Rowing" },
  { id: "YOGA", label: "Yoga" },
  { id: "OTHER", label: "Other" },
] as const;
export type ActivityType = (typeof activityTypes)[number]["id"];
export const activityLabel = (type?: string) => activityTypes.find((item) => item.id === type)?.label ?? "Workout";

type ActivityVariant = { id: string; label: string; manualOnly?: boolean };
type GpsActivity = {
  home: string; tracker: string; name: string; heading: string; maxMetersPerSecond: number;
  distances: number[]; planDistance: number; variants: ActivityVariant[];
};
export const gpsActivities = {
  ROWING: {
    home: "/rowing", tracker: "/row-tracker", name: "row", heading: "Rowing", maxMetersPerSecond: 12,
    distances: [1, 2, 5, 10], planDistance: 5, variants: [{ id: "outdoor", label: "Outdoor rowing" }],
  },
  RUN: {
    home: "/running", tracker: "/run-tracker", name: "run", heading: "Running", maxMetersPerSecond: 12,
    distances: [3, 5, 10, 21.1], planDistance: 5,
    variants: [{ id: "outdoor", label: "Outdoor running" }, { id: "trail", label: "Trail running" }],
  },
  WALK: {
    home: "/walking", tracker: "/walk-tracker", name: "walk", heading: "Walking", maxMetersPerSecond: 12,
    distances: [1, 2, 3, 5], planDistance: 2, variants: [{ id: "outdoor", label: "Walking" }],
  },
  CYCLING: {
    home: "/cycling", tracker: "/ride-tracker", name: "ride", heading: "Cycling", maxMetersPerSecond: 30,
    distances: [5, 10, 20, 40], planDistance: 10,
    variants: [{ id: "road", label: "Road cycling" }, { id: "mountain", label: "Mountain biking" }, { id: "indoor", label: "Indoor cycling", manualOnly: true }],
  },
  HIKING: {
    home: "/hiking", tracker: "/hike-tracker", name: "hike", heading: "Hiking", maxMetersPerSecond: 12,
    distances: [2, 5, 8, 12], planDistance: 5, variants: [{ id: "trail", label: "Hiking" }],
  },
  SKATING: {
    home: "/skating", tracker: "/skate-tracker", name: "skate", heading: "Skating", maxMetersPerSecond: 20,
    distances: [2, 5, 10, 15], planDistance: 5, variants: [{ id: "roller", label: "Roller skating" }, { id: "inline", label: "Inline skating" }],
  },
  SWIMMING: {
    home: "/swimming", tracker: "/swim-tracker", name: "swim", heading: "Swimming", maxMetersPerSecond: 4,
    distances: [0.25, 0.5, 1, 2], planDistance: 0.5, variants: [{ id: "open-water", label: "Open-water swimming" }],
  },
} satisfies Partial<Record<ActivityType, GpsActivity>>;

export type GpsActivityType = keyof typeof gpsActivities;
export const gpsActivityTypes = Object.keys(gpsActivities) as GpsActivityType[];
export const isGpsActivity = (activity: unknown): activity is GpsActivityType => typeof activity === "string" && Object.hasOwn(gpsActivities, activity);

export function gpsVariant(activity: GpsActivityType, variant?: string | null): ActivityVariant {
  const variants = gpsActivities[activity].variants;
  return variants.find(option => option.id === variant) ?? variants[0];
}
