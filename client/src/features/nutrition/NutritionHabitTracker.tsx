import { useEffect, useState } from "react";
import { useApi } from "../../lib/api-context";
import { useDataRevision } from "../../lib/data-sync";
import { useLanguage } from "../../lib/language";
import { InsightHabitTracker } from "../insights/InsightHabitTracker";
import type { RunPeriod } from "../insights/run-today-data";

const ranges: ("Today" | RunPeriod)[] = ["Today", "1M", "6M", "1Y", "All time"];

/** Nutrition logging consistency is independent of the selected meal filter. */
export function NutritionHabitTracker({ until }: { until: string }) {
  const { api } = useApi();
  const { t } = useLanguage();
  const revision = useDataRevision();
  const [range, setRange] = useState<"Today" | RunPeriod>("1M");
  const [history, setHistory] = useState<{ until: string; dates: string[] } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError(false);
    setHistory(null);
    api.request<{ data: { entries: { date: string; hasLog: boolean }[] } }>(
      `/reports/nutrition/history?date=${encodeURIComponent(until)}&range=ALL`, { signal: controller.signal }
    ).then(({ data }) => {
      if (!controller.signal.aborted) setHistory({ until, dates: data.entries.filter(day => day.hasLog).map(day => day.date) });
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [api, until, revision]);
  return <div className="grid min-w-0 gap-2">
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={t("Habit tracker period")}>
      {ranges.map(item => <button key={item} type="button" aria-pressed={range === item} onClick={() => setRange(item)}
        className={`min-h-11 px-1 text-xs font-semibold ${range === item ? "bg-action text-on-bright" : "bg-soft text-ink"}`}>{t(item)}</button>)}
    </div>
    <p className="text-xs text-muted">{t("All meals")}</p>
    {error ? <p role="alert" className="bg-surface p-3 text-sm text-muted">{t("Couldn’t load nutrition history.")}</p>
      : history?.until !== until ? <p role="status" className="bg-surface p-3 text-sm text-muted">{t("Loading…")}</p>
      : <InsightHabitTracker dates={history.dates} until={until} range={range} />}
  </div>;
}
