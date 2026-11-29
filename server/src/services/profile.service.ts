import { prisma } from "../loaders/prisma.js";
import type { AvatarId } from "../constants/avatars.js";

type ProfileInput = { name: string; avatarId: AvatarId; heightCm?: number | null; weightKg?: number | null; targetWeightKg?: number | null; age?: number | null; nutritionSex?: string | null; activityLevel?: string | null };

const ninetyDaysFromToday = () => {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  end.setUTCDate(end.getUTCDate() + 90);
  return end;
};

export const updateProfile = (userId: string, input: ProfileInput) => prisma.$transaction(async (tx) => {
  const current = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  const nextWeight = input.weightKg === undefined ? current.weightKg : input.weightKg;
  const nextTarget = input.targetWeightKg === undefined ? current.targetWeightKg : input.targetWeightKg;
  const changed = nextTarget !== current.targetWeightKg;
  return tx.user.update({
    where: { id: userId },
    data: {
      ...input,
      ...(changed ? { goalStartWeightKg: nextTarget ? nextWeight : null, weightGoalDate: nextTarget ? ninetyDaysFromToday() : null } : {}),
      ...(!changed && nextTarget && current.goalStartWeightKg === null && nextWeight ? { goalStartWeightKg: nextWeight } : {}),
    },
    select: { id: true, name: true, email: true, avatarId: true, heightCm: true, weightKg: true, targetWeightKg: true, goalStartWeightKg: true, weightGoalDate: true, age: true, nutritionSex: true, activityLevel: true },
  });
});

export const getProfile = (userId: string) => prisma.user.findUniqueOrThrow({
  where: { id: userId },
  select: { id: true, name: true, email: true, avatarId: true, heightCm: true, weightKg: true, targetWeightKg: true, goalStartWeightKg: true, weightGoalDate: true, age: true, nutritionSex: true, activityLevel: true },
});
