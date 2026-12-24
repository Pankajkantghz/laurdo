import { useLanguage } from "../../lib/language";
import { formatMessage } from "../../lib/format-count";
import { localDateKey } from "../../lib/dates";
import { useState } from "react";
import { BarChart } from "./BarChart";
import { TrendChart } from "./TrendChart";
import { chartRanges, rangeStart } from "../../lib/chart-range";
import { todayKey } from "../../lib/api";

type Point = { date: string; label: string; value: number };
export const DateRangeChart = ({ points, label, unit, until = todayKey(), bars = false, emptyTitle, emptyDescription, initialRange = "1M" }: { points: Point[]; label: string; unit: string; until?: string; bars?: boolean; emptyTitle?: string; emptyDescription?: string; initialRange?: typeof chartRanges[number] }) => {
  const { t, locale } = useLanguage();
  const [range, setRange] = useState(initialRange);
  const end = until.slice(0, 10);
  const datedPoints = points.map(point => ({ ...point, date: localDateKey(point.date) }));
  const from = range === "ALL" ? (datedPoints.map(point => point.date.slice(0, 10)).sort()[0] ?? rangeStart(end, "1M")) : rangeStart(end, range);
  const visible = datedPoints.filter(point => point.date.slice(0, 10) <= end && point.date.slice(0, 10) >= from).sort((a, b) => a.date.localeCompare(b.date));
  const barPoints = [];
  if (bars) {
    const monthly = range === "1Y" || range === "5Y" || range === "ALL";
    const totals = new Map<string, number>();
    for (const point of visible) {
      const key = point.date.slice(0, monthly ? 7 : 10);
      totals.set(key, (totals.get(key) ?? 0) + point.value);
    }
    const cursor = new Date(`${from}T00:00:00Z`);
    if (monthly) cursor.setUTCDate(1);
    while (cursor.toISOString().slice(0, 10) <= end) {
      const key = cursor.toISOString().slice(0, monthly ? 7 : 10);
      barPoints.push({ date: monthly ? undefined : key, label: cursor.toLocaleDateString(locale, monthly ? { month: "short", year: "numeric", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" }), value: totals.get(key) ?? 0 });
      if (monthly) cursor.setUTCMonth(cursor.getUTCMonth() + 1); else cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return <div className="w-full min-w-0 max-w-full"><div className="mb-3 flex min-w-0 gap-1 rounded-lg bg-soft p-1" role="group" aria-label={`${label}: ${t("Chart time range")}`}>{chartRanges.map(value => <button className="min-h-9 min-w-0 flex-1 rounded-md text-xs text-muted transition-colors hover:text-ink aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-accent aria-pressed:shadow-sm" type="button" key={value} aria-label={value === "ALL" ? t("Show all time") : formatMessage(t("Show last {range}"), { range: t(value) })} aria-pressed={range === value} onClick={() => setRange(value)}>{value === "ALL" ? t("All") : t(value)}</button>)}</div>{bars ? <BarChart key={range + until} points={barPoints} label={label} unit={unit} /> : <TrendChart emptyTitle={emptyTitle} emptyDescription={emptyDescription} domain={[from, end]} key={range + until} points={visible} label={label} unit={unit} />}</div>;
};
