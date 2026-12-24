import { useLanguage } from "../../lib/language";
import { useEffect, useState } from "react";
import { BarChart } from "../../components/common/BarChart";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { prettyDate, todayKey } from "../../lib/api";
import { useApi } from "../../lib/api-context";
import type { Nutrition } from "./NutritionSection";

type Props = { chartHeight?: number; entries: Nutrition[]; selectedDate: string; onSelect: (date: string) => void };

export const DailyNutritionHistory = ({ entries, selectedDate, chartHeight }: Props) => {
  const { t, locale } = useLanguage();
  const formatAmount = (amount: number) => amount.toLocaleString(locale, { maximumFractionDigits: 1 });
  const { api } = useApi();
  const chartUntil = todayKey();
  const [range, setRange] = useState("1M");
  const [history, setHistory] = useState<Nutrition[]>(entries);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true); setHistoryError(null); setPickedDate(null);
    api.request<{ data: { entries: Nutrition[] } }>(`/reports/nutrition/history?date=${encodeURIComponent(chartUntil)}&range=${range}`)
      .then(result => { if (!cancelled) setHistory(result.data.entries); })
      .catch(error => { if (!cancelled) setHistoryError(error instanceof Error ? error.message : "Could not load history"); })
      .finally(() => { if (!cancelled) setHistoryLoading(false); });
    return () => { cancelled = true; };
  }, [api, chartUntil, range, entries]);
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
  const chartLabel = (date: string) => monthly ? new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" }) : prettyDate(date);
  const picked = chartEntries.find((entry) => entry.date.slice(0, 10) === pickedDate);
  return <>
    <Card className="nutrition-history-chart-card flex h-full min-h-0 flex-col rounded-[14px] border-line bg-surface shadow-none"><CardHeader className="px-6 pt-6 pb-4 max-md:px-5 max-md:pt-5"><CardTitle>{t('Calories by date')}</CardTitle><p className="text-xs text-muted">{t('Choose a bar to see nutrition details.')}</p></CardHeader><CardContent className="flex flex-1 flex-col px-6 pt-0 pb-5 max-md:px-5 max-md:pb-5"><section className="daily-history-chart m-0 flex flex-1 flex-col border-0 p-0"><div className="mb-3 flex gap-1.5" role="group" aria-label={t("Chart time range")}>{["1W", "1M", "1Y", "5Y", "ALL"].map(value => <button className="min-h-9 flex-1 rounded-lg text-xs text-muted hover:text-moss aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-moss" type="button" key={value} aria-pressed={range === value} onClick={() => setRange(value)}>{value === "ALL" ? t("All") : t(value)}</button>)}</div><p className="mb-4 mt-2 text-xs leading-relaxed text-muted">{monthly ? t("Monthly daily averages") : t("Daily calorie totals")}</p>{historyLoading ? <p role="status" className="text-xs text-muted">{t('Loading history…')}</p> : historyError ? <p role="alert" className="text-xs text-muted">{historyError}</p> : <BarChart height={chartHeight} key={range + chartUntil} points={chartEntries.map((entry) => ({ date: monthly ? undefined : entry.date, label: chartLabel(entry.date), value: entry.calories }))} label={monthly ? t("Monthly average daily calories") : t("Daily calories by date")} unit="kcal" detailOnClickOnly onSelect={(index) => setPickedDate(chartEntries[index].date.slice(0, 10))} selectedIndex={picked ? chartEntries.findIndex((entry) => entry.date.slice(0, 10) === pickedDate) : null} renderDetail={(index) => { const day = chartEntries[index]; return <><div className="flex justify-between gap-2.5 text-[11px]"><strong className="font-semibold">{chartLabel(day.date)}</strong><span className="whitespace-nowrap text-moss">{formatAmount(day.calories)} kcal</span></div><p className="mt-2 text-[11px] leading-[1.8] tabular-nums text-muted">P {formatAmount(day.protein)}g · C {formatAmount(day.carbs)}g<br />F {formatAmount(day.fat)}g · Fi {formatAmount(day.fibre)}g · W {formatAmount(day.waterMl)}ml</p></>; }} />}
    <p className="mt-3 text-[10px] leading-[1.8] text-muted">P = Protein · C = Carbs · F = Fat · Fi = Fibre · W = Water</p>
    </section>
  </CardContent></Card></>;
};
