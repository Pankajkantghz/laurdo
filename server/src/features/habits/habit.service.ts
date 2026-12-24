import { HabitFrequency } from "../../generated/prisma/client.js";
import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate, utcDateKey } from "../../utils/date.js";

const isHabitScheduled = (
  frequency: HabitFrequency,
  daysOfWeek: number[],
  dateKey: string,
): boolean =>
  frequency === "DAILY" ||
  daysOfWeek.includes(dateKeyToUtcDate(dateKey).getUTCDay());

export const createHabitForUser = async (
  userId: string,
  input: {
    name: string;
    description?: string;
    frequency: HabitFrequency;
    daysOfWeek: number[];
  },
) =>
  prisma.habit.create({
    data: {
      userId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      frequency: input.frequency,
      daysOfWeek: input.daysOfWeek,
    },
  });

export const completeHabitForUser = async (
  userId: string,
  habitId: string,
  dateKey: string,
) => {
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId, isActive: true },
    select: { id: true, createdAt: true, frequency: true, daysOfWeek: true },
  });
  if (!habit) return { kind: "not_found" as const };
  if (
    dateKey < utcDateKey(habit.createdAt) ||
    !isHabitScheduled(habit.frequency, habit.daysOfWeek, dateKey)
  ) {
    return { kind: "not_scheduled" as const };
  }

  const date = dateKeyToUtcDate(dateKey);
  const completion = await prisma.habitCompletion.upsert({
    where: { habitId_date: { habitId, date } },
    create: { habitId, date },
    update: {},
  });
  return { kind: "ok" as const, completion };
};
