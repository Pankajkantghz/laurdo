import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../loaders/prisma.js";
import { addDaysToDateKey, dateKeyToUtcDate, getDateKeyRange, utcDateKey } from "../../utils/date.js";
import { calculateTarget, estimateAdaptiveTdee, TargetError, type DataCoverage, type TargetInput, type TargetResult } from "./target-engine.js";

type Db = Prisma.TransactionClient;
type Source = "onboarding" | "adaptive_recalibration" | "manual_override";
const json = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
export const targetTableUnavailable = (error: unknown): boolean => {
  if (!error || typeof error !== "object") return false;
  const detail = error as { code?: string; message?: string; meta?: unknown };
  return detail.code === "P2021" && /nutrition_targets/i.test(`${detail.message ?? ""} ${JSON.stringify(detail.meta ?? "")}`);
};
export const currentTarget = (userId: string, db: Db = prisma) => db.nutritionTarget.findFirst({
  where: { userId, effectiveFrom: { lte: new Date() } }, orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
});
export const targetHistory = (userId: string) => prisma.nutritionTarget.findMany({
  where: { userId, effectiveFrom: { lte: new Date() } },
  orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }], take: 20,
});

const persist = (db: Db, userId: string, input: TargetInput, result: TargetResult, source: Source) =>
  db.nutritionTarget.create({ data: {
    userId, goalType: input.goalType, goalRateKgPerWeek: result.goalRateKgPerWeek,
    formulaVersion: result.formulaVersion, activityMultiplier: result.activityMultiplier,
    bmr: result.bmr, tdee: result.tdee, dailyCalorieTarget: result.dailyCalorieTarget,
    proteinG: result.proteinG, carbsG: result.carbsG, fatG: result.fatG, fiberG: result.fiberG,
    source, inputs: json(input), details: json(result),
  } });

const prepareTarget = async (db: Db, userId: string, input: TargetInput, today: string) => {
  const current = await currentTarget(userId, db);
  const previousInput = current?.inputs as unknown as TargetInput | undefined;
  let resolved = input;
  // A goal switch uses the recent weight trend when the user has not edited weight.
  if (current && previousInput && current.goalType !== input.goalType && Math.abs(previousInput.weightKg - input.weightKg) < 0.01) {
    const weights = await db.weightEntry.findMany({ where: { userId, date: {
      gte: dateKeyToUtcDate(addDaysToDateKey(today, -6)), lte: dateKeyToUtcDate(today),
    } }, select: { weightKg: true } });
    if (weights.length >= 4) resolved = { ...input, weightKg: weights.reduce((sum, row) => sum + row.weightKg, 0) / weights.length };
  }
  const adaptive = await db.nutritionTarget.findFirst({ where: {
    userId, source: "adaptive_recalibration", effectiveFrom: { gte: new Date(Date.now() - 28 * 86400000) },
  }, orderBy: { effectiveFrom: "desc" } });
  const prior = adaptive?.inputs as unknown as TargetInput | undefined;
  const reuse = adaptive && prior && prior.activityLevel === resolved.activityLevel &&
    prior.heightCm === resolved.heightCm && prior.ageYears === resolved.ageYears &&
    prior.sexAtBirth === resolved.sexAtBirth && prior.bodyFatPercent === resolved.bodyFatPercent &&
    Math.abs(prior.weightKg - resolved.weightKg) / resolved.weightKg <= 0.05;
  const coverage = reuse ? (adaptive.details as unknown as TargetResult).calculation.dataCoverage ?? undefined : undefined;
  return { input: resolved, result: calculateTarget(resolved, today, reuse ? adaptive.tdee : undefined, coverage) };
};

export const previewTarget = async (userId: string, input: TargetInput, today: string) =>
  (await prepareTarget(prisma, userId, input, today)).result;

export const saveTarget = async (userId: string, input: TargetInput, today: string) =>
  prisma.$transaction(async db => {
    await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const prepared = await prepareTarget(db, userId, input, today);
    return persist(db, userId, prepared.input, prepared.result, input.manualCalories === undefined ? "onboarding" : "manual_override");
  });

export const recalibrateTarget = async (userId: string, days: number, today: string) =>
  prisma.$transaction(async db => {
    await db.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    const current = await currentTarget(userId, db);
    if (!current) throw new TargetError("Save a target before recalibrating.");
    const input = current.inputs as unknown as TargetInput;
    if (input.manualCalories !== undefined) throw new TargetError("Switch to an automatic target before recalibrating.");
    const last = await db.nutritionTarget.findFirst({ where: { userId, source: "adaptive_recalibration" }, orderBy: { effectiveFrom: "desc" } });
    if (last && Date.now() - last.effectiveFrom.getTime() < 7 * 86400000)
      throw new TargetError("Recalibration is available once every seven days.");
    const end = addDaysToDateKey(today, -1), start = addDaysToDateKey(end, 1 - days);
    const from = dateKeyToUtcDate(start), through = dateKeyToUtcDate(end);
    const [logs, weights, meals] = await Promise.all([
      db.dailyLog.findMany({ where: { userId, date: { gte: from, lte: through } }, select: { date: true, calories: true } }),
      db.weightEntry.findMany({ where: { userId, date: { gte: from, lte: through } }, select: { date: true, weightKg: true } }),
      db.nutritionMeal.findMany({ where: { userId, date: { gte: from, lte: through } }, select: { missingNutrients: true } }),
    ]);
    if (meals.some(meal => Array.isArray(meal.missingNutrients) && meal.missingNutrients.includes("calories")))
      throw new TargetError("Some food entries have missing calories. Complete those logs before recalibrating.");
    const intakeByDate = new Map(logs.map(log => [utcDateKey(log.date), Number(log.calories)]));
    const weightByDate = new Map(weights.map(weight => [utcDateKey(weight.date), weight.weightKg]));
    const observations = getDateKeyRange(start, end).map(date => ({ date, intake: intakeByDate.get(date) ?? 0, weightKg: weightByDate.get(date) }));
    const calibrated = estimateAdaptiveTdee(observations, current.tdee);
    const recent = observations.slice(-7).flatMap(day => day.weightKg === undefined ? [] : [day.weightKg]);
    const weightKg = recent.reduce((sum, value) => sum + value, 0) / recent.length;
    const updated = { ...input, weightKg };
    // A deadline remains a deadline, so its remaining pace is recalculated on the new date.
    const coverage: DataCoverage = { days, weightDays: weights.length };
    const result = calculateTarget(updated, today, calibrated, coverage);
    return persist(db, userId, updated, result, "adaptive_recalibration");
  });
