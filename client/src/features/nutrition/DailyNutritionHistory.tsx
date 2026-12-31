import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, CalendarDays, ChevronDown, MousePointer2 } from "lucide-react";
import { useLanguage } from "../../lib/language";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { todayKey } from "../../lib/api";
import { useApi } from "../../lib/api-context";
import type { Nutrition } from "./NutritionSection";

type HistoryEntry = Nutrition & { hasLog?: boolean };
type Props = { chartHeight?: number; embedded?: boolean; entries: Nutrition[]; selectedDate: string; onSelect: (date: string) => void; goals?: Partial<Record<Metric, number>>; onRangeChange?: (selection: NutritionHistorySelection) => void };
const ranges = ["1W", "1M", "1Y", "5Y", "ALL"] as const;
export type NutritionHistoryRange = typeof ranges[number];
export type NutritionHistorySelection = { range: NutritionHistoryRange; endDate: string };
const metrics = [
  { key: "calories", label: "Calories", unit: "kcal", color: "bg-action" },
  { key: "protein", label: "Protein", unit: "g", color: "bg-lavender" },
  { key: "carbs", label: "Carbs", unit: "g", color: "bg-butter" },
  { key: "fat", label: "Fat", unit: "g", color: "bg-blush" },
  { key: "fibre", label: "Fibre", unit: "g", color: "bg-mint" },
  { key: "waterMl", label: "Water", unit: "ml", color: "bg-[#b9dff5]" },
] as const;
type Metric = typeof metrics[number]["key"];
type Bucket = { key: string; days: HistoryEntry[]; value: number; partial: boolean };

const hasLog = (entry: HistoryEntry) => entry.hasLog ?? (
  metrics.some(metric => entry[metric.key] > 0) || !!entry.missingNutrients?.length
);

export const DailyNutritionHistory = ({ entries, selectedDate, chartHeight = 190, embedded = false, onSelect, goals, onRangeChange }: Props) => {
  const { t, locale } = useLanguage();
  const controlId = useId();
  const { api } = useApi();
  const [endDate, setEndDate] = useState(selectedDate || todayKey());
  const [range, setRange] = useState<NutritionHistoryRange>("1M");
  const [metric, setMetric] = useState<Metric>("calories");
  const [history, setHistory] = useState<HistoryEntry[]>(entries);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (selectedDate) setEndDate(selectedDate); }, [selectedDate]);
  useEffect(() => { onRangeChange?.({ range, endDate }); }, [range, endDate, onRangeChange]);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(""); setPicked(null);
    api.request<{ data: { entries: HistoryEntry[] } }>(`/reports/nutrition/history?date=${encodeURIComponent(endDate)}&range=${range}`)
      .then(result => { if (active) setHistory(result.data.entries); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, endDate, range]);
  const selectedMetric = metrics.find(item => item.key === metric)!;
  const granularity = range === "5Y" || (range === "ALL" && history.length > 730) ? "month" :
    range === "1Y" || (range === "ALL" && history.length > 90) ? "month" : "day";
  const buckets = useMemo<Bucket[]>(() => {
    const groups = new Map<string, HistoryEntry[]>();
    for (const day of history) {
      const key = granularity === "month" ? day.date.slice(0, 7) : day.date;
      const rows = groups.get(key);
      if (rows) rows.push(day); else groups.set(key, [day]);
    }
    return [...groups].map(([key, rows]) => {
      const days = rows.filter(hasLog);
      return { key, days, value: days.length ? days.reduce((sum, day) => sum + day[metric], 0) / days.length : 0,
        partial: days.some(day => day.missingNutrients?.includes(metric)) };
    });
  }, [history, granularity, metric]);
  const format = (value: number, digits = 1) => value.toLocaleString(locale, { maximumFractionDigits: digits });
  const dateLabel = (key: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${key.length === 7 ? key + "-01" : key}T12:00:00Z`).toLocaleDateString(locale, { ...options, timeZone: "UTC" });
  const label = (key: string, full = false) => dateLabel(key, granularity === "month"
    ? { month: "short", year: "numeric" } : { month: "short", day: "numeric", ...(full ? { year: "numeric" } : {}) });
  const goal = goals?.[metric] && goals[metric]! > 0 ? goals[metric]! : null;
  const max = Math.max(1, goal ?? 0, ...buckets.map(bucket => bucket.value)) * 1.2;
  const loggedDays = buckets.reduce((count, bucket) => count + bucket.days.length, 0);
  const periodTotal = history.filter(hasLog).reduce((sum, day) => sum + day[metric], 0);
  const chosen = buckets.find(bucket => bucket.key === picked);
  useEffect(() => {
    if (loading || error) return;
    const latest = [...buckets].reverse().find(bucket => bucket.days.length > 0);
    setPicked(current => current && buckets.some(bucket => bucket.key === current) ? current : latest?.key ?? null);
  }, [buckets, loading, error]);
  const tickIndices = new Set(Array.from({ length: Math.min(5, buckets.length) }, (_, index) =>
    Math.round(index * (buckets.length - 1) / Math.max(1, Math.min(5, buckets.length) - 1))));
  const anyLogs = buckets.some(bucket => bucket.days.length > 0);
  return <Card className={`min-w-0 rounded-[20px] border-0 bg-surface shadow-none ${embedded ? "nutrition-history-embedded !bg-transparent !p-0" : ""}`}>
    <CardHeader className={`gap-1 ${embedded ? "!p-0 pb-3" : "px-4 pt-4 pb-2"}`}>
      <CardTitle className={embedded ? "text-base tracking-tight" : ""}>Nutrition trends</CardTitle>
      <p className="text-xs text-muted">Explore your logged nutrition over time.</p>
    </CardHeader>
    <CardContent className={`grid min-w-0 gap-3 ${embedded ? "!px-0 !pt-3 !pb-0" : "px-4 pb-4"}`}>
      <div className="flex gap-1 rounded-full bg-soft p-1" role="group" aria-label={t("Chart time range")}>
        {ranges.map(value => <button key={value} type="button" aria-pressed={range === value} onClick={() => setRange(value)}
          className={`min-h-9 flex-1 rounded-full text-xs font-semibold ${range === value ? "bg-action text-on-bright" : "text-muted hover:text-ink"}`}>{value === "ALL" ? t("All") : value}</button>)}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(120px,100%),1fr))] gap-3">
        <div className="grid min-w-0 gap-1.5">
          <label htmlFor={`${controlId}-nutrient`} className="text-[11px] font-medium text-muted">Nutrient</label>
          <div className="relative min-w-0">
            <select id={`${controlId}-nutrient`} value={metric} onChange={event => { setMetric(event.target.value as Metric); setPicked(null); }}
              className="h-11 w-full min-w-0 appearance-none rounded-xl border border-line bg-soft pr-8 pl-3 text-[13px] font-semibold text-ink outline-none focus:border-action focus:ring-2 focus:ring-action/25">
              {metrics.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
            <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
          </div>
        </div>
        <div className="grid min-w-0 gap-1.5">
          <label htmlFor={`${controlId}-date`} className="text-[11px] font-medium text-muted">Ending on</label>
          <div className="relative min-w-0">
            <input ref={dateInputRef} id={`${controlId}-date`} type="date" value={endDate} max={todayKey()} onChange={event => { if (event.target.value) setEndDate(event.target.value); }}
              className="h-11 w-full min-w-0 rounded-xl border border-line bg-soft pr-8 pl-2 text-[12px] font-semibold text-ink outline-none focus:border-action focus:ring-2 focus:ring-action/25 [&::-webkit-calendar-picker-indicator]:hidden" />
            <button type="button" aria-label="Open ending date calendar" onClick={() => {
              const input = dateInputRef.current;
              if (!input) return;
              try { if (input.showPicker) input.showPicker(); else input.focus(); } catch { input.focus(); }
            }} className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink">
              <CalendarDays size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
      <div className={embedded ? "history-chart-panel grid min-w-0 gap-3 bg-surface p-3.5" : "grid min-w-0 gap-3"}>
      <div className={`flex flex-wrap items-end justify-between gap-2 ${embedded ? "" : "border-t border-line pt-3"}`}>
        <div>
          <h3 className="text-sm font-bold">{selectedMetric.label} by date</h3>
          <p className="text-[11px] text-muted">{granularity === "month" ? "Monthly averages per logged day" : "Daily totals"} · {selectedMetric.unit}</p>
        </div>
        {!loading && !error && loggedDays > 0 && <div className="text-right">
          <strong className={`text-lg leading-none ${embedded ? "text-ink" : "text-action"}`}>{format(periodTotal)} <span className="text-xs">{selectedMetric.unit}</span></strong>
          <p className="text-[10px] text-muted">Period total</p>
        </div>}
      </div>
      {loading ? <p role="status" className="text-xs text-muted">{t("Loading history…")}</p> :
        error ? <p role="alert" className="text-sm text-red-400">{error}</p> : !anyLogs ?
          <p className="rounded-xl bg-soft p-4 text-sm text-muted">No nutrition logs in this period.</p> :
          <div className="min-w-0">
            <div className="min-w-0 pt-2">
                <div>
                  <div className={`relative ${embedded ? "border-b border-line" : ""}`} style={{ height: chartHeight }}>
                    {goal !== null && <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-mint" style={{ bottom: `${goal / max * 100}%` }}>
                      <span className="absolute top-0 left-0 rounded-sm bg-surface pr-1 text-[10px] font-medium text-mint">Goal {format(goal)} {selectedMetric.unit}</span>
                    </div>}
                    <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
                      {buckets.map(bucket => <button key={bucket.key} type="button" aria-pressed={picked === bucket.key}
                        aria-label={`${label(bucket.key, true)}: ${bucket.days.length ? format(bucket.value) + " " + selectedMetric.unit : "No log"}`}
                        onClick={() => setPicked(bucket.key)} className="group relative flex min-w-0 items-end justify-center focus-visible:outline-2 focus-visible:outline-action">
                        <span className={`relative w-[55%] max-w-8 rounded-full ${embedded && picked === bucket.key ? "bg-accent" : "bg-action"} ${!bucket.days.length ? embedded ? "opacity-0" : "opacity-50" : picked === bucket.key ? "opacity-100" : "opacity-85 group-hover:opacity-100"}`}
                          style={{ height: bucket.value > 0 ? `${bucket.value / max * 100}%` : "2px" }}>
                          {bucket.days.length > 0 && buckets.length <= 7 && <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[10px] text-muted">{format(bucket.value, 0)}</span>}
                        </span>
                      </button>)}
                    </div>
                  </div>
                  <div className="relative h-7 text-[10px] text-muted">
                    {[...tickIndices].map(index => <span key={index} className="absolute top-1 whitespace-nowrap"
                      style={{ left: `${(index + 0.5) / buckets.length * 100}%`, transform: index === 0 ? "none" : index === buckets.length - 1 ? "translateX(-100%)" : "translateX(-50%)" }}>{label(buckets[index].key)}</span>)}
                  </div>
                </div>
            </div>
          </div>}
      </div>
      {!loading && !error && anyLogs && (chosen ? <div className={`grid gap-3 ${embedded ? "bg-surface p-3.5" : "rounded-2xl bg-surface p-4"}`} aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-muted">{granularity === "day" ? "Daily breakdown" : "Monthly breakdown"}</p>
                  <strong className={embedded ? "text-base" : "text-sm"}>{label(chosen.key, true)}</strong>
                </div>
                <div className="text-right">
                  <strong className={`text-lg ${embedded ? "text-accent" : "text-action"}`}>{chosen.days.length ? format(chosen.value) : "—"} <span className="text-xs">{chosen.days.length ? selectedMetric.unit : ""}</span></strong>
                  {(!embedded || chosen.partial) && <p className="text-[10px] text-muted">{selectedMetric.label}{chosen.partial ? " · partial" : ""}</p>}
                </div>
              </div>
              {granularity === "day" && chosen.days.length > 0 && <>
                <div className={embedded ? "grid" : "grid grid-cols-2 gap-2"}>
                  {metrics.filter(item => item.key !== metric).map(item => <div key={item.key} className={embedded ? "flex items-center justify-between gap-2 border-t border-line py-2 text-xs" : `flex flex-wrap items-center justify-between gap-1 rounded-xl px-2.5 py-2 text-[11px] text-on-bright ${item.color}`}>
                    <span className="flex items-center gap-2">{embedded && <span className={`size-2 ${item.color}`} aria-hidden="true" />}{item.label}</span>
                    <strong>{format(chosen.days[0][item.key])} {item.unit}{chosen.days[0].missingNutrients?.includes(item.key) ? "*" : ""}</strong>
                  </div>)}
                </div>
                {!embedded && <button type="button" onClick={() => onSelect(chosen.key)} className="flex min-h-10 items-center justify-between rounded-full bg-soft px-3 text-xs font-semibold text-action">
                  {t("Open daily log")} <ArrowRight size={15} aria-hidden="true" />
                </button>}
              </>}
              {granularity === "month" && chosen.days.length > 0 && <>
                <p className="text-xs text-muted">Average across {chosen.days.length} logged {chosen.days.length === 1 ? "day" : "days"}.</p>
                <div className="grid max-h-48 overflow-y-auto">
                  {chosen.days.map(day => <button key={day.date} type="button" onClick={() => onSelect(day.date)}
                    className="flex min-h-10 items-center justify-between gap-2 border-t border-line text-left text-xs">
                    <span>{dateLabel(day.date, { month: "short", day: "numeric", year: "numeric" })}</span>
                    <strong>{format(day[metric])} {selectedMetric.unit} ›</strong>
                  </button>)}
                </div>
              </>}
            </div> : <p className="mt-2 flex items-center gap-2 text-xs text-muted"><MousePointer2 size={14} aria-hidden="true" /> Select a bar for details</p>)}
      {history.some(day => day.missingNutrients?.length) && <p className="text-xs text-muted">Some totals are partial because food data is missing.</p>}
    </CardContent>
  </Card>;
};
