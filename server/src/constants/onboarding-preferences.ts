import { z } from "zod";

const setupSchema = z.object({
  activities: z.array(z.enum(["gym", "home", "running", "walking", "cycling", "hiking", "skating", "rowing", "swimming", "yoga", "sports", "other", "nutrition"])).max(13).optional(),
  otherActivity: z.string().trim().max(80).optional(),
  energy: z.enum(["kcal", "kJ"]).optional(), weekStart: z.enum(["monday", "sunday", "saturday"]).optional(),
  areas: z.array(z.enum(["knee", "lowerBack", "shoulder", "neck", "ankle", "wrist", "other"])).max(7).optional(),
  food: z.enum(["none", "vegetarian", "eggetarian", "vegan"]).optional(), sleep: z.enum(["under6", "6-7", "7-8", "8plus"]).optional(),
  sessionMinutes: z.union([z.literal(30), z.literal(45), z.literal(60), z.literal(90), z.literal(120)]).optional(),
  trainingStyle: z.enum(["full", "upperLower", "ppl", "auto"]).optional(),
  runFrequency: z.enum(["0", "1-2", "3-4", "5plus"]).optional(), race: z.enum(["none", "5k", "10k", "21k", "42k", "trail"]).optional(),
  runSurface: z.enum(["road", "trail", "treadmill", "track"]).optional(),
  days: z.array(z.number().int().min(0).max(6)).max(7).refine(days => new Set(days).size === days.length).optional(),
  time: z.enum(["morning", "noon", "evening", "night", "varies"]).optional(),
  reminder: z.enum(["hour", "morning", "none"]).optional(), missedDay: z.enum(["move", "skip", "ask"]).optional(),
}).strict();

export const onboardingPreferencesSchema = z.object({
  completed: z.literal(true),
  goal: z.enum(["muscle", "strength", "lose", "maintain", "fitness", "running", "mobility", "habit"]),
  units: z.object({ weight: z.enum(["kg", "lb"]), height: z.enum(["cm", "ft"]), distance: z.enum(["km", "mi"]) }),
  training: z.enum(["gym", "running", "both", "home", "nutrition", "activities"]),
  equipment: z.enum(["full", "barbell", "dumbbells", "machines", "home", "none", "kettlebells", "bands", "pullup"]).optional(),
  homeEquipment: z.array(z.enum(["dumbbells", "barbell", "kettlebells", "bands", "pullup", "bench", "machines"])).max(7).refine(items => new Set(items).size === items.length).optional(),
  setup: setupSchema.optional(),
  runningLevel: z.enum(["new", "2-3", "5", "10", "half"]).optional(),
  trainingDays: z.number().int().min(1).max(7),
}).strict();
export type OnboardingPreferences = z.infer<typeof onboardingPreferencesSchema>;
