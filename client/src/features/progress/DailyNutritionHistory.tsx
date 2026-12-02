import { useEffect, useState } from "react";
import { BarChart } from "../../components/common/BarChart";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { prettyDate } from "../../lib/api";
import { useApi } from "../../lib/api-context";
import type { Nutrition } from "./NutritionSection";

type Props = { chartHeight?: number; entries: Nutrition[]; selectedDate: string; onSelect: (date: string) => void };
const formatAmount = (amount: number) => amount.toLocaleString(undefined, { maximumFractionDigits: 1 });

export const DailyNutritionHistory = ({ entries, selectedDate, chartHeight }: Props) => {
  const { api } = useApi();
  const [range, setRange] = useState("1M");
  const [history, setHistory] = useState<Nutrition[]>(entries);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true); setHistoryError(null); setPickedDate(null);
    api.request<{ data: { entries: Nutrition[] } }>(`/reports/nutrition/history?date=${encodeURIComponent(selectedDate)}&range=${range}`)
      .then(result => { if (!cancelled) setHistory(result.data.entries); })
      .catch(error => { if (!cancelled) setHistoryError(error instanceof Error ? error.message : "Could not load history"); })
      .finally(() => { if (!cancelled) setHistoryLoading(false); });
    return () => { cancelled = true; };
  }, [api, selectedDate, range, entries]);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  useEffect(() => { setPickedDate(null); }, [selectedDate]);
  const monthly = range === "1Y" || range === "5Y" || (range === "ALL" && history.length > 90);
  const groups = new Map<string, Nutrition[]>();
  for (const entry of history) {
    const key = monthly ? entry.date.slice(0, 7) : entry.date.slice(0, 10);
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const chartEntries = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, rows]) => ({
    date: monthly ? `${key}-01` : key,
    ...Object.fromEntries((["calories", "protein", "carbs", "fat", "fibre", "waterMl"] as const).map(field => [field, rows.reduce((sum, row) => sum + row[field], 0) / rows.length])),
  })) as Nutrition[];
  const chartLabel = (date: string) => monthly ? new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString(undefined, { month: "short", year: "numeric", timeZone: "UTC" }) : prettyDate(date);
  const picked = chartEntries.find((entry) => entry.date.slice(0, 10) === pickedDate);
  return <>
    <Card className="nutrition-history-chart-card"><CardHeader><CardTitle>Calories by date</CardTitle><p className="text-xs text-muted">Choose a bar to see nutrition details.</p></CardHeader><CardContent><section className="daily-history-chart"><div className="nutrition-chart-ranges" role="group" aria-label="Chart time range">{["1W", "1M", "1Y", "5Y", "ALL"].map(value => <button type="button" key={value} aria-pressed={range === value} onClick={() => setRange(value)}>{value === "ALL" ? "All" : value}</button>)}</div><p className="text-xs text-muted">{monthly ? "Monthly daily averages" : "Daily calorie totals"}</p>{historyLoading ? <p role="status" className="text-xs text-muted">Loading history…</p> : historyError ? <p role="alert" className="text-xs text-muted">{historyError}</p> : <BarChart height={chartHeight} key={range + selectedDate} points={chartEntries.map((entry) => ({ date: monthly ? undefined : entry.date, label: chartLabel(entry.date), value: entry.calories }))} label={monthly ? "Monthly average daily calories" : "Daily calories by date"} unit="kcal" detailOnClickOnly onSelect={(index) => setPickedDate(chartEntries[index].date.slice(0, 10))} selectedIndex={picked ? chartEntries.findIndex((entry) => entry.date.slice(0, 10) === pickedDate) : null} renderDetail={(index) => { const day = chartEntries[index]; return <><div className="calorie-point-heading"><strong>{chartLabel(day.date)}</strong><span>{formatAmount(day.calories)} kcal</span></div><p className="calorie-point-macros">P {formatAmount(day.protein)}g · C {formatAmount(day.carbs)}g<br />F {formatAmount(day.fat)}g · Fi {formatAmount(day.fibre)}g · W {formatAmount(day.waterMl)}ml</p></>; }} />}
    <p className="calorie-chart-key">P = Protein · C = Carbs · F = Fat · Fi = Fibre · W = Water</p>
    </section>
  </CardContent></Card></>;
};
