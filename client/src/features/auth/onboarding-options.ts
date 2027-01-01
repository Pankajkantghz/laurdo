export const setupActivities = ["gym", "home", "running", "walking", "cycling", "hiking", "skating", "rowing", "swimming", "yoga", "sports", "other", "nutrition"] as const;
export type SetupActivity = typeof setupActivities[number];
export const setupAreas = ["knee", "lowerBack", "shoulder", "neck", "ankle", "wrist", "other"] as const;
export type OnboardingSetup = {
  activities?: SetupActivity[];
  otherActivity?: string;
  energy?: "kcal" | "kJ";
  weekStart?: "monday" | "sunday" | "saturday";
  areas?: typeof setupAreas[number][];
  food?: "none" | "vegetarian" | "eggetarian" | "vegan";
  sleep?: "under6" | "6-7" | "7-8" | "8plus";
  sessionMinutes?: 30 | 45 | 60 | 90 | 120;
  trainingStyle?: "full" | "upperLower" | "ppl" | "auto";
  runFrequency?: "0" | "1-2" | "3-4" | "5plus";
  race?: "none" | "5k" | "10k" | "21k" | "42k" | "trail";
  runSurface?: "road" | "trail" | "treadmill" | "track";
  days?: number[];
  time?: "morning" | "noon" | "evening" | "night" | "varies";
  reminder?: "hour" | "morning" | "none";
  missedDay?: "move" | "skip" | "ask";
};

export const legacyTraining = (activities: SetupActivity[]): "gym" | "running" | "both" | "home" | "nutrition" | "activities" => {
  const gym = activities.includes("gym"), home = activities.includes("home"), run = activities.includes("running");
  if ((gym || home) && run) return "both";
  if (gym) return "gym";
  if (home) return "home";
  if (run) return "running";
  return activities.length === 1 && activities[0] === "nutrition" ? "nutrition" : "activities";
};
