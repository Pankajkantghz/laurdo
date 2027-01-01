import { useState } from "react";
import { localDateKey } from "../../lib/dates";
import { useLanguage } from "../../lib/language";
import type { GpsActivityType } from "../../lib/activity-types";
import { shiftDay } from "./workout-analytics-data";
import { ProgressMetricGrid } from "./ProgressMetrics";

type GpsReportEntry = {
  date: string; distanceKm: number | null; durationSeconds: number | null;
  caloriesBurned?: number | null; maxSpeedKmh?: number | null; elevationM?: number | null;
};

export function GpsActivitySummary({ entries, until, activity }: { entries: GpsReportEntry[]; until: string; activity: GpsActivityType }) {
  const { t, locale } = useLanguage();
  const [range, setRange] = useState<"week" | "month">("month");
  const from = range === "week" ? shiftDay(until, -6) : shiftDay(until, -29);
  const history = entries.filter(entry => localDateKey(entry.date) <= until);
  const recent = history.filter(entry => localDateKey(entry.date) >= from);
  const totalDistance = recent.reduce((total, entry) => total + (entry.distanceKm ?? 0), 0);
  const totalTime = recent.reduce((total, entry) => total + (entry.durationSeconds ?? 0), 0);
  const timedDistance = recent.filter(entry => (entry.distanceKm ?? 0) > 0 && (entry.durationSeconds ?? 0) > 0);
  const distanceWithTime = timedDistance.reduce((total, entry) => total + (entry.distanceKm ?? 0), 0);
  const timeWithDistance = timedDistance.reduce((total, entry) => total + (entry.durationSeconds ?? 0), 0);
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 });
  const swimming = activity === "SWIMMING";
  const distance = (km: number) => swimming ? number(km * 1000) : number(km);
  const distanceUnit = swimming ? "m" : "km";
  const calories = recent.flatMap(entry => entry.caloriesBurned == null ? [] : [entry.caloriesBurned]);
  const elevation = recent.flatMap(entry => entry.elevationM == null ? [] : [entry.elevationM]);
  const longest = history.reduce((max, entry) => Math.max(max, entry.distanceKm ?? 0), 0);
  const fastest = history.reduce((max, entry) => Math.max(max, entry.maxSpeedKmh ?? 0), 0);
  const highest = history.reduce((max, entry) => Math.max(max, entry.elevationM ?? 0), 0);

  return <section className="grid gap-3">
    <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("Activity summary period")}>
      {([["week", "Last 7 days"], ["month", "Last 30 days"]] as const).map(([key, label]) => (
        <button type="button" key={key} aria-pressed={range === key} onClick={() => setRange(key)}
          className={`min-h-11 px-3 text-sm font-semibold ${range === key ? "bg-action text-on-bright" : "bg-surface text-muted"}`}>{t(label)}</button>
      ))}
    </div>
    <ProgressMetricGrid metrics={[
      { label: "Completed sessions", value: recent.length },
      { label: "Total distance", value: distance(totalDistance), unit: distanceUnit },
      { label: "Duration", value: number(Math.round(totalTime / 60)), unit: "min" },
      { label: "Average speed", value: timeWithDistance ? number(distanceWithTime * 3600 / timeWithDistance) : "—", unit: timeWithDistance ? "km/h" : undefined },
      ...(calories.length ? [{ label: "Est. calories", value: number(calories.reduce((sum, value) => sum + value, 0)), unit: "kcal" }] : []),
      ...(!swimming && elevation.length ? [{ label: "Elevation gain", value: number(elevation.reduce((sum, value) => sum + value, 0)), unit: "m" }] : []),
    ]} />
    {(longest > 0 || fastest > 0 || (!swimming && highest > 0)) && <section className="grid gap-2 bg-surface p-4">
      <h2 className="font-semibold">{t("Personal records")}</h2>
      <dl className="grid gap-2 text-sm">
        {[
          { label: "Longest distance", value: longest ? `${distance(longest)} ${distanceUnit}` : null },
          { label: "Top recorded speed", value: fastest ? `${number(fastest)} km/h` : null },
          { label: "Most elevation gained", value: !swimming && highest ? `${number(highest)} m` : null },
        ].map(record => record.value && <div key={record.label} className="flex justify-between gap-3">
          <dt className="text-muted">{t(record.label)}</dt><dd className="font-semibold text-accent">{record.value}</dd>
        </div>)}
      </dl>
    </section>}
  </section>;
}
