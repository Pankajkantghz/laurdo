import { shiftCalendarDay, shiftDay, weekOf } from "./workout-analytics-data";

export type MuscleHistoryDay = { date: string; sets: Record<string, number> };
export type BalanceRange = "current" | "1W" | "1M" | "3M" | "1Y";
export const muscleBalanceGroups = [
  { label: "Chest", categories: ["CHEST"] },
  { label: "Back", categories: ["BACK"] },
  { label: "Shoulders", categories: ["SHOULDER"] },
  { label: "Arms", categories: ["BICEPS", "TRICEPS", "FOREARMS", "BICEPS_TRICEPS"] },
  { label: "Legs", categories: ["LEG", "GLUTES"] },
  { label: "Core", categories: ["ABS"] },
];

export function muscleBalanceData(history: MuscleHistoryDay[], until: string, range: BalanceRange) {
  const from = range === "current" ? weekOf(until) : range === "1W" ? shiftDay(until, -6)
    : shiftDay(shiftCalendarDay(until, range === "1M" ? -1 : range === "3M" ? -3 : -12), 1);
  const days = Math.round((Date.parse(until) - Date.parse(from)) / 86400000) + 1;
  const previousFrom = shiftDay(from, -days);
  const count = (start: string, end: string) => {
    const rows = history.filter(row => row.date >= start && row.date <= end);
    const sets = muscleBalanceGroups.map(group => rows.reduce((sum, row) =>
      sum + group.categories.reduce((n, category) => n + (row.sets[category] ?? 0), 0), 0));
    const total = sets.reduce((sum, n) => sum + n, 0);
    const shares = sets.map(n => total ? n / total : 0);
    // Rescale distance from an even split so one group scores 0 and an even split scores 100.
    const distance = shares.reduce((sum, share) => sum + Math.abs(share - 1 / shares.length), 0) / 2;
    const score = total ? Math.max(0, 100 * (1 - distance / (1 - 1 / shares.length))) : null;
    return { sets, total, shares, score };
  };
  return { current: count(from, until), previous: count(previousFrom, shiftDay(from, -1)) };
}
