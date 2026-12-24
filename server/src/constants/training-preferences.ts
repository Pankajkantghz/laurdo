import { z } from "zod";

export const trainingPreferencesSchema = z.object({
  goal: z.enum(["MUSCLE", "STRENGTH", "FITNESS", "CONSISTENCY"]),
  experience: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]),
  workoutType: z.enum(["GYM", "HOME", "CALISTHENICS", "CROSSFIT"]),
  gender: z.enum(["MAN", "WOMAN", "NON_BINARY", "ANOTHER", "PREFER_NOT"]).optional(),
});

export type TrainingPreferences = z.infer<typeof trainingPreferencesSchema>;
