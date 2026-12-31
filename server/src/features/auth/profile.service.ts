import { prisma } from "../../loaders/prisma.js";
import type { OnboardingPreferences } from "../../constants/onboarding-preferences.js";
import type { TrainingPreferences } from "../../constants/training-preferences.js";
import type { AvatarId } from "../../constants/avatars.js";

type ProfileInput = { onboardingPreferences?: OnboardingPreferences; dailyStepGoal?: number; trainingPreferences?: TrainingPreferences; nutritionGoal?: string | null; goalDurationDays?: number; name: string; avatarId: AvatarId; heightCm?: number | null; weightKg?: number | null; targetWeightKg?: number | null; age?: number | null; nutritionSex?: string | null; activityLevel?: string | null };

const goalDateFromToday = (days: number) => {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  end.setUTCDate(end.getUTCDate() + days);
  return end;
};

export const updateProfile = (userId: string, input: ProfileInput) => prisma.$transaction(async (tx) => {
  const current = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  const nextWeight = input.weightKg === undefined ? current.weightKg : input.weightKg;
  const nextTarget = input.targetWeightKg === undefined ? current.targetWeightKg : input.targetWeightKg;
  const duration = input.goalDurationDays ?? current.goalDurationDays;
  const changed = nextTarget !== current.targetWeightKg || (Boolean(nextTarget) && duration !== current.goalDurationDays);
  return tx.user.update({
    where: { id: userId },
    data: {
      ...input,
      ...(changed ? { goalStartWeightKg: nextTarget ? nextWeight : null, goalStartedAt: nextTarget ? goalDateFromToday(0) : null, weightGoalDate: nextTarget ? goalDateFromToday(duration) : null } : {}),
      ...(!changed && nextTarget && current.goalStartWeightKg === null && nextWeight ? { goalStartWeightKg: nextWeight } : {}),
    },
    select: { preferredLanguage: true, trainingPreferences: true, onboardingPreferences: true, dailyStepGoal: true, id: true, name: true, email: true, avatarId: true, heightCm: true, weightKg: true, targetWeightKg: true, goalStartWeightKg: true, weightGoalDate: true, goalStartedAt: true, goalDurationDays: true, age: true, nutritionGoal: true, nutritionSex: true, activityLevel: true },
  });
});

export const getProfile = (userId: string) => prisma.user.findUniqueOrThrow({
  where: { id: userId },
  select: { preferredLanguage: true, trainingPreferences: true, onboardingPreferences: true, dailyStepGoal: true, id: true, name: true, email: true, avatarId: true, heightCm: true, weightKg: true, targetWeightKg: true, goalStartWeightKg: true, weightGoalDate: true, goalStartedAt: true, goalDurationDays: true, age: true, nutritionGoal: true, nutritionSex: true, activityLevel: true },
});
