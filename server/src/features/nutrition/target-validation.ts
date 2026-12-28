import { z } from "zod";
import { dateSchema } from "../../api/schemas/date.schema.js";

const finite = () => z.number().finite();
export const targetInputSchema = z.object({
  weightKg: finite().min(20).max(400), heightCm: finite().min(50).max(260),
  ageYears: z.number().int().min(19).max(120), sexAtBirth: z.enum(["male", "female"]),
  bodyFatPercent: finite().min(3).max(65).optional(),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  goalType: z.enum(["cut", "maintain", "bulk"]),
  goalRateKgPerWeek: finite().min(-5).max(5).optional(),
  targetWeightKg: finite().min(20).max(400).optional(), deadline: dateSchema.optional(),
  unitSystem: z.enum(["metric", "imperial"]),
  pregnantOrBreastfeeding: z.boolean(), clinicalReview: z.boolean(),
  manualCalories: finite().min(1).max(15000).optional(),
}).strict().superRefine((value, ctx) => {
  const add = (message: string) => ctx.addIssue({ code: "custom", message });
  if ((value.targetWeightKg === undefined) !== (value.deadline === undefined)) add("Provide both target weight and deadline.");
  if (value.targetWeightKg !== undefined && value.goalRateKgPerWeek !== undefined) add("Choose a weekly rate or a target and deadline.");
  if (value.goalType === "maintain" && (value.targetWeightKg !== undefined || (value.goalRateKgPerWeek ?? 0) !== 0)) add("Maintenance requires a zero rate.");
  if (value.goalType === "cut" && value.goalRateKgPerWeek !== undefined && value.goalRateKgPerWeek >= 0) add("A cut rate must be negative.");
  if (value.goalType === "bulk" && value.goalRateKgPerWeek !== undefined && value.goalRateKgPerWeek <= 0) add("A bulk rate must be positive.");
});
export const recalibrationSchema = z.object({
  days: z.union([z.literal(14), z.literal(21), z.literal(28)]).default(14),
  confirmComplete: z.literal(true),
}).strict();
