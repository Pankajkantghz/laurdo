export const activityTypes = [
  { id: "GYM", label: "Workout" },
  { id: "RUN", label: "Run" },
  { id: "CYCLING", label: "Cycling" },
  { id: "WALK", label: "Walk" },
  { id: "SWIMMING", label: "Swimming" },
  { id: "HIKING", label: "Hiking" },
  { id: "ROWING", label: "Rowing" },
  { id: "YOGA", label: "Yoga" },
  { id: "OTHER", label: "Other" },
] as const;
export type ActivityType = (typeof activityTypes)[number]["id"];
export const activityLabel = (type?: string) => activityTypes.find((item) => item.id === type)?.label ?? "Workout";
