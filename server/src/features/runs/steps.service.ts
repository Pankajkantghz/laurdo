import { prisma } from "../../loaders/prisma.js";
import { dateKeyToUtcDate } from "../../utils/date.js";

export const getDailySteps = async (userId: string, dateKey: string) => {
  const [record, user] = await Promise.all([
    prisma.dailyLog.findUnique({ where: { userId_date: { userId, date: dateKeyToUtcDate(dateKey) } }, select: { steps: true, stepsSource: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { dailyStepGoal: true } }),
  ]);
  return { date: dateKey, steps: record?.steps ?? 0, source: record?.stepsSource ?? null, goal: user.dailyStepGoal };
};
export const updateDailySteps = async (userId: string, dateKey: string, input: { steps?: number; goal?: number | null }) => {
  const date = dateKeyToUtcDate(dateKey);
  await prisma.$transaction(async (tx) => {
    if (input.steps !== undefined) {
      await tx.dailyLog.upsert({ where: { userId_date: { userId, date } }, create: { userId, date, steps: input.steps, stepsSource: "manual" }, update: { steps: input.steps, stepsSource: "manual" } });
    }
    if (input.goal !== undefined) await tx.user.update({ where: { id: userId }, data: { dailyStepGoal: input.goal } });
  });
  return getDailySteps(userId, dateKey);
};

// Device totals are cumulative. Repeated or delayed uploads must never add the
// same steps twice, or overwrite a user's manual correction.
export const syncDeviceSteps = async (userId: string, dateKey: string, steps: number) => {
  const date = dateKeyToUtcDate(dateKey);
  await prisma.$transaction(async tx => {
    await tx.dailyLog.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, steps, stepsSource: "device" },
      update: {},
    });
    await tx.dailyLog.updateMany({
      where: { userId, date, AND: [
        { OR: [{ stepsSource: null }, { stepsSource: "device" }] },
        { steps: { lte: steps } },
      ] },
      data: { steps, stepsSource: "device" },
    });
  });
  return getDailySteps(userId, dateKey);
};

export const getStepHistory = async (userId: string, range: number | "1W" | "1M" | "1Y" | "5Y" | "ALL", selectedDate?: string) => {
  const today = selectedDate ? dateKeyToUtcDate(selectedDate) : new Date(); today.setUTCHours(0, 0, 0, 0);
  const from = new Date(today);
  if (typeof range === "number") from.setUTCDate(from.getUTCDate() - range + 1);
  else if (range === "1W") from.setUTCDate(from.getUTCDate() - 6);
  else if (range === "ALL") {
    const first = await prisma.dailyLog.findFirst({ where: { userId, steps: { gt: 0 }, date: { lte: today } }, orderBy: { date: "asc" }, select: { date: true } });
    if (first) from.setTime(first.date.getTime());
  } else {
    const day = from.getUTCDate();
    from.setUTCDate(1);
    from.setUTCMonth(from.getUTCMonth() - (range === "1M" ? 1 : range === "1Y" ? 12 : 60));
    const lastDay = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 0)).getUTCDate();
    from.setUTCDate(Math.min(day, lastDay));
  }
  const days = Math.round((today.getTime() - from.getTime()) / 86400000) + 1;
  const [records, aggregate] = await Promise.all([
    prisma.dailyLog.findMany({ where: { userId, date: { gte: from, lte: today } }, select: { date: true, steps: true }, orderBy: { date: "asc" } }),
    prisma.dailyLog.aggregate({ where: { userId, date: { lte: today } }, _sum: { steps: true } }),
  ]);
  const byDate = new Map(records.map((row) => [row.date.toISOString().slice(0, 10), row.steps]));
  const entries = Array.from({ length: days }, (_, index) => {
    const date = new Date(from); date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return { date: key, steps: byDate.get(key) ?? 0 };
  });
  const totalSteps = entries.reduce((sum, entry) => sum + entry.steps, 0);
  return { days, from: from.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10), allTimeSteps: aggregate._sum.steps ?? 0, totalSteps, averageSteps: Math.round(totalSteps / days), activeDays: entries.filter((entry) => entry.steps > 0).length, entries };
};
