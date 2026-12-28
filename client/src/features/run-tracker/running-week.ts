import { localDateKey } from "../../lib/dates";
export type RunEntry = { id: string; ranAt: string; distanceKm: number; durationSeconds: number; hasRoute?: boolean };
export function runningWeek(entries: RunEntry[], until: string) {
  const end = new Date(until + "T12:00:00");
  const monday = new Date(end);
  monday.setDate(end.getDate() - (end.getDay() + 6) % 7);
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday); day.setDate(monday.getDate() + index);
    return { key: localDateKey(day), label: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(day) };
  });
  const week = entries.filter(run => days.some(day => day.key === localDateKey(run.ranAt)));
  const distance = week.reduce((n, run) => n + Number(run.distanceKm), 0);
  const duration = week.reduce((n, run) => n + run.durationSeconds, 0);
  const weekKey = (value: Date) => {
    const d = new Date(value); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return localDateKey(d);
  };
  const weeks = new Set(entries.map(run => weekKey(new Date(run.ranAt))));
  const cursor = new Date(monday);
  if (!weeks.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while (weeks.has(localDateKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 7); }
  return { days, week, distance, duration, streak };
}
