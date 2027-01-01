export type WorkoutHistoryPoint = {
  id: string; date: string; sets: number; reps: number; volume: number; durationSeconds: number | null;
  exercises?: { name: string; sets: number; reps: number; volume: number; maxWeight: number; seconds?: number }[];
};
export type WorkoutRange = "TODAY" | "1W" | "1M" | "4W" | "3M" | "6M" | "1Y" | "ALL";
export const shiftDay = (day: string, offset: number) => {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
export const weekOf = (day: string) => shiftDay(day, -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7));
export const shiftMonth = (day: string, offset: number) => {
  const d = new Date(day.slice(0, 7) + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 10);
};
// Move by calendar months, clamping dates such as March 31 to February's end.
export const shiftCalendarDay = (day: string, offset: number) => {
  const month = shiftMonth(day, offset);
  const lastDay = shiftDay(shiftMonth(month, 1), -1);
  return month.slice(0, 8) + String(Math.min(Number(day.slice(8)), Number(lastDay.slice(8)))).padStart(2, "0");
};
export const rangeFrom = (until: string, range: WorkoutRange, history: WorkoutHistoryPoint[]) =>
  range === "TODAY" ? until : range === "1W" ? shiftDay(until, -6) : range === "1M" ? until.slice(0, 7) + "-01" : range === "6M" ? shiftMonth(until, -5) :
  range === "4W" ? shiftDay(until, -27) : range === "3M" ? shiftMonth(until, -((Number(until.slice(5, 7)) - 1) % 3)) :
  range === "1Y" ? until.slice(0, 4) + "-01-01" : history.filter(row => row.date <= until).map(row => row.date).sort()[0] ?? until;
export const workoutWeekStreak = (history: WorkoutHistoryPoint[], until: string) => {
  const weeks = new Set(history.filter(row => row.date <= until).map(row => weekOf(row.date)));
  let week = weekOf(until);
  if (!weeks.has(week)) week = shiftDay(week, -7);
  let count = 0;
  while (weeks.has(week)) { count++; week = shiftDay(week, -7); }
  return count;
};
export const recentWorkoutDays = (history: WorkoutHistoryPoint[], until: string, count = 30) => {
  const trained = new Set(history.filter(row => row.date <= until).map(row => row.date));
  return Array.from({ length: count }, (_, index) => {
    const date = shiftDay(until, index - count + 1);
    return { date, trained: trained.has(date) };
  });
};
export const summarize = (rows: WorkoutHistoryPoint[]) => ({
  workouts: rows.length,
  sets: rows.reduce((n, row) => n + row.sets, 0),
  volume: rows.reduce((n, row) => n + row.volume, 0),
  days: new Set(rows.map(row => row.date)).size,
  seconds: rows.reduce((n, row) => n + (row.durationSeconds != null && row.durationSeconds > 0 ? row.durationSeconds : 0), 0),
  timed: rows.filter(row => row.durationSeconds != null && row.durationSeconds > 0).length,
});
export const quarterlyChartData = (history: WorkoutHistoryPoint[], until: string) => {
  const quarterStart = rangeFrom(until, "3M", history);
  const from = shiftMonth(quarterStart, -9);
  const rows = history.filter(row => row.date >= from && row.date <= until);
  const buckets = Array.from({ length: 4 }, (_, index) => {
    const date = shiftMonth(from, index * 3);
    const end = shiftMonth(date, 3);
    return { date, totals: summarize(rows.filter(row => row.date >= date && row.date < end)) };
  });
  return { rows, totals: summarize(rows), buckets };
};
export const periodData = (history: WorkoutHistoryPoint[], until: string, range: WorkoutRange) => {
  const from = rangeFrom(until, range, history);
  const days = Math.round((Date.parse(until) - Date.parse(from)) / 86400000) + 1;
  const rows = history.filter(row => row.date >= from && row.date <= until);
  // Compare a quarter to the same part of the preceding calendar quarter.
  const previousFrom = range === "3M" ? shiftMonth(from, -3) : shiftDay(from, -days);
  const previousThrough = range === "3M" ? shiftCalendarDay(until, -3) : shiftDay(from, -1);
  const previous = range === "ALL" ? [] : history.filter(row => row.date >= previousFrom && row.date <= previousThrough);
  const buckets: { date: string; totals: ReturnType<typeof summarize> }[] = [];
  const daily = range === "1W" || range === "TODAY";
  const weekly = range === "1M" || range === "4W";
  let cursor = daily ? from : weekly ? weekOf(from) : from.slice(0, 7) + "-01";
  while (cursor <= until) {
    const next = daily ? shiftDay(cursor, 1) : weekly ? shiftDay(cursor, 7) : shiftMonth(cursor, 1);
    buckets.push({ date: cursor, totals: summarize(rows.filter(row => row.date >= cursor && row.date < next)) });
    cursor = next;
  }
  return { from, rows, totals: summarize(rows), previous: summarize(previous), hasPrevious: previous.length > 0, buckets };
};
export const workoutCsv = (rows: WorkoutHistoryPoint[]) => [
  "Date,Workout ID,Sets,Reps,Volume (kg),Duration (seconds)",
  ...rows.map(row => [row.date, row.id, row.sets, row.reps, row.volume, row.durationSeconds ?? ""]
    .map(value => '"' + String(value).replaceAll('"', '""') + '"').join(",")),
].join("\r\n");
