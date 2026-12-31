import { z } from "zod";

export const onboardingPreferencesSchema = z.object({
  completed: z.literal(true),
  goal: z.enum(["muscle", "lose", "maintain", "fitness", "running"]),
  units: z.object({ weight: z.enum(["kg", "lb"]), height: z.enum(["cm", "ft"]), distance: z.enum(["km", "mi"]) }),
  training: z.enum(["gym", "running", "both", "home", "nutrition"]),
  equipment: z.enum(["full", "barbell", "dumbbells", "machines"]).optional(),
  runningLevel: z.enum(["new", "2-3", "5", "10"]).optional(),
  trainingDays: z.number().int().min(1).max(7),
}).strict();
export type OnboardingPreferences = z.infer<typeof onboardingPreferencesSchema>;
