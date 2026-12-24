import { prisma } from "../../loaders/prisma";
export const isAdminUser = async (id: string): Promise<boolean> => {
  const emails = (process.env.ADMIN_EMAILS ?? "").split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return false;
  const user = await prisma.user.findUnique({ where: { id }, select: { email: true } });
  return Boolean(user && emails.includes(user.email.toLowerCase()));
};
export const recordActiveDay = async (userId: string) => {
  const date = new Date(); date.setUTCHours(0, 0, 0, 0);
  await prisma.userActivityDay.upsert({ where: { userId_date: { userId, date } }, create: { userId, date }, update: {} });
};
export const adminAnalytics = async () => {
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const since = (days: number) => new Date(today.getTime() - (days - 1) * 86400000);
  const [totalUsers, totalVisits, days, firstVisit, firstActivity, registrations] = await Promise.all([
    prisma.user.count(), prisma.appVisit.count(),
    prisma.userActivityDay.findMany({ where: { date: { gte: since(30) } }, select: { userId: true, date: true } }),
    prisma.appVisit.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    prisma.userActivityDay.findFirst({ orderBy: { date: "asc" }, select: { date: true } }),
    prisma.user.findMany({ where: { createdAt: { gte: since(30) } }, select: { createdAt: true } }),
  ]);
  const active = (period: number) => new Set(days.filter(day => day.date >= since(period)).map(day => day.userId)).size;
  const mau = active(30);
  return { totalUsers, totalVisits, dau: active(1), wau: active(7), mau, activeUsers: mau, inactiveUsers: totalUsers - mau,
    timezone: "UTC", trackingSince: firstVisit?.createdAt ?? firstActivity?.date ?? null,
    daily: Array.from({ length: 30 }, (_, index) => { const date = new Date(since(30).getTime() + index * 86400000).toISOString().slice(0, 10); return { date, activeUsers: days.filter(day => day.date.toISOString().slice(0, 10) === date).length, registrations: registrations.filter(user => user.createdAt.toISOString().slice(0, 10) === date).length }; }),
  };
};

export const adminActivityHistory = async (range: "week" | "month" | "year" | "all") => {
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  let from = new Date(today);
  if (range === "all") {
    const first = await prisma.userActivityDay.findFirst({ orderBy: { date: "asc" }, select: { date: true } });
    from = first?.date ?? today;
  } else if (range === "year") { from.setUTCFullYear(from.getUTCFullYear() - 1); from.setUTCDate(from.getUTCDate() + 1); }
  else { from.setUTCDate(from.getUTCDate() - (range === "week" ? 6 : 29)); }
  const rows = await prisma.userActivityDay.findMany({ where: { date: { gte: from, lte: today } }, select: { date: true, userId: true } });
  const monthly = range === "year" || (range === "all" && today.getTime() - from.getTime() > 90 * 86400000);
  const groups = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = row.date.toISOString().slice(0, monthly ? 7 : 10);
    const users = groups.get(key) ?? new Set<string>(); users.add(row.userId); groups.set(key, users);
  }
  const cursor = new Date(from); if (monthly) cursor.setUTCDate(1);
  const points: { date: string; activeUsers: number }[] = [];
  while (cursor <= today) {
    const key = cursor.toISOString().slice(0, monthly ? 7 : 10);
    points.push({ date: monthly ? `${key}-01` : key, activeUsers: groups.get(key)?.size ?? 0 });
    if (monthly) cursor.setUTCMonth(cursor.getUTCMonth() + 1); else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return { points, monthly, from: from.toISOString().slice(0, 10), to: today.toISOString().slice(0, 10) };
};
