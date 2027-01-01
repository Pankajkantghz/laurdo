import { useState, type PointerEvent } from "react";
import { useLanguage } from "../../lib/language";
import { localDateKey } from "../../lib/dates";
import { clockText, paceText } from "../run-tracker/gps-utils";
import { shiftDay, shiftMonth } from "./workout-analytics-data";
import type { RunPeriod } from "./run-today-data";

type Entry = { id: string; ranAt: string; distanceKm: number; durationSeconds: number };
type Bucket = { key: string; label: string; distance: number; seconds: number; runs: number };
const sum = (runs: Entry[]) => runs.reduce((n, run) => n + Number(run.distanceKm), 0);
const shortDate = (key: string, locale: string) => new Date(key + "T12:00:00Z").toLocaleDateString(locale, { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = (key: string, locale: string) => new Date(key + "-01T12:00:00Z").toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" });
const monthName = (key: string, locale: string) => new Date(key + "-01T12:00:00Z").toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" });

function distanceBuckets(runs: Entry[], range: RunPeriod, until: string, locale: string): Bucket[] {
  const filtered = runs.filter(run => localDateKey(run.ranAt) <= until);
  const month = until.slice(0, 7);
  if (range === "1M") {
    const last = Number(shiftDay(shiftMonth(until, 1), -1).slice(-2));
    const out: Bucket[] = [];
    for (let day = 1; day <= last; day += 7) {
      const start = month + "-" + String(day).padStart(2, "0");
      const end = month + "-" + String(Math.min(last, day + 6)).padStart(2, "0");
      const rows = filtered.filter(run => localDateKey(run.ranAt) >= start && localDateKey(run.ranAt) <= end);
      out.push({ key: start, label: `${shortDate(start, locale)}–${Number(end.slice(-2))}`, distance: sum(rows),
        seconds: rows.reduce((n, run) => n + run.durationSeconds, 0), runs: rows.length });
    }
    return out;
  }
  const first = range === "All time" ? (filtered.map(run => localDateKey(run.ranAt).slice(0, 7)).sort()[0] ?? month)
    : range === "6M" ? shiftMonth(until, -5).slice(0, 7) : until.slice(0, 4) + "-01";
  const buckets: Bucket[] = [];
  for (let key = first; key <= month && buckets.length < 1200; key = shiftMonth(key + "-01", 1).slice(0, 7)) {
    const rows = filtered.filter(run => localDateKey(run.ranAt).slice(0, 7) === key);
    buckets.push({ key, label: monthLabel(key, locale), distance: sum(rows),
      seconds: rows.reduce((n, run) => n + run.durationSeconds, 0), runs: rows.length });
  }
  return buckets;
}

function paceBuckets(runs: Entry[], range: RunPeriod, until: string, locale: string): Bucket[] {
  if (range === "1M") return [...runs].filter(run => localDateKey(run.ranAt) <= until)
    .sort((a, b) => a.ranAt.localeCompare(b.ranAt))
    .map(run => ({ key: run.id, label: shortDate(localDateKey(run.ranAt), locale), distance: Number(run.distanceKm), seconds: run.durationSeconds, runs: 1 }));
  const months = distanceBuckets(runs, range, until, locale);
  if (range !== "All time") return months;
  const quarters = new Map<string, Bucket>();
  for (const item of months) {
    const key = item.key.slice(0, 4) + "-" + String(Math.floor((Number(item.key.slice(-2)) - 1) / 3) * 3 + 1).padStart(2, "0");
    const bucket = quarters.get(key) ?? { key, label: monthLabel(key, locale), distance: 0, seconds: 0, runs: 0 };
    bucket.distance += item.distance;
    bucket.seconds += item.seconds;
    bucket.runs += item.runs;
    quarters.set(key, bucket);
  }
  return [...quarters.values()];
}

function TrendSvg({ buckets, kind, goal, average, locale }: { buckets: Bucket[]; kind: "distance" | "pace"; goal?: number; average?: number; locale: string }) {
  const [selected, setSelected] = useState<number | null>(null);
  const values = buckets.map(bucket => kind === "distance" ? bucket.distance : bucket.distance > 0 ? bucket.seconds / bucket.distance : null);
  const latestRecorded = values.reduce<number>((last, value, index) => value != null && value > 0 ? index : last, 0);
  const active: number = selected == null ? latestRecorded : Math.min(selected, buckets.length - 1);
  const width = 380, height = 205, left = 35, right = 12, top = 17, bottom = 28;
  const chartWidth = width - left - right, chartHeight = height - top - bottom;
  const actual = values.filter((value): value is number => value != null && value > 0);
  const low = kind === "pace" ? Math.max(0, Math.min(...actual, average ?? Infinity) - 12) : 0;
  const high = kind === "pace" ? Math.max(...actual, average ?? 0) + 12 : Math.max(1, ...actual, goal ?? 0) * 1.13;
  const y = (value: number) => top + (kind === "pace" ? (value - low) : (high - value)) / (high - low) * chartHeight;
  const x = (index: number) => left + chartWidth * (index + .5) / Math.max(1, buckets.length);
  const axis = (value: number) => kind === "pace" ? clockText(Math.round(value)) : String(Math.round(value));
  const selectedValue = values[active];
  const tooltip = selectedValue == null || selectedValue <= 0 ? "—" : kind === "pace" ? paceText(buckets[active].seconds, buckets[active].distance) + " /km" : `${selectedValue.toLocaleString(locale, { maximumFractionDigits: 1 })} km`;
  const line = values.map((value, index) => value == null || value <= 0 ? null : { x: x(index), y: y(value) });
  const paths: { line: string; area: string }[] = [];
  let current: { x: number; y: number }[] = [];
  for (const point of line) {
    if (point) current.push(point);
    else if (current.length) {
      const linePath = current.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
      paths.push({ line: linePath, area: `${linePath} L${current.at(-1)!.x},${height - bottom} L${current[0].x},${height - bottom} Z` });
      current = [];
    }
  }
  if (current.length) {
    const linePath = current.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
    paths.push({ line: linePath, area: `${linePath} L${current.at(-1)!.x},${height - bottom} L${current[0].x},${height - bottom} Z` });
  }
  const choose = (event: PointerEvent<SVGSVGElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - bounds.left) / bounds.width * width;
    setSelected(Math.max(0, Math.min(buckets.length - 1, Math.floor((px - left) / chartWidth * buckets.length))));
  };
  return <div className="min-w-0 overflow-x-auto">
    <div className="relative min-w-[320px]">
      <div className="absolute right-0 top-0 z-10 bg-action px-2 py-1 text-xs text-on-bright" aria-live="polite">
        <strong className="block">{tooltip}</strong>{buckets[active]?.label}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full touch-pan-y" role="img"
        aria-label={kind === "distance" ? "Run distance over time" : "Run pace over time"}
        onPointerMove={choose} onPointerDown={choose}>
        {Array.from({ length: 4 }, (_, index) => {
          const value = low + (high - low) * index / 3;
          return <g key={index}><line x1={left} x2={width - right} y1={y(value)} y2={y(value)} stroke="var(--line)" />
            <text x={left - 5} y={y(value) + 3} textAnchor="end" fill="var(--subtle)" fontSize="9">{axis(value)}</text></g>;
        })}
        {kind === "distance" ? values.map((value, index) => <rect key={index} x={x(index) - Math.max(2, chartWidth / buckets.length * .33)}
          width={Math.max(4, chartWidth / buckets.length * .66)} y={y(value ?? 0)} height={Math.max(1, height - bottom - y(value ?? 0))}
          fill={index === active ? "var(--accent)" : "var(--action)"} />)
          : paths.map((path, index) => <g key={index}>
            <path d={path.area} fill="var(--action)" opacity=".35" />
            <path d={path.line} fill="none" stroke="var(--accent)" strokeWidth="2" />
          </g>)}
        {kind === "pace" && line.map((point, index) => point && <circle key={index} cx={point.x} cy={point.y} r={index === active ? 4 : 2.5} fill={index === active ? "white" : "var(--accent)"} />)}
        {goal != null && goal >= low && goal <= high && <line x1={left} x2={width - right} y1={y(goal)} y2={y(goal)} stroke="#39d679" strokeDasharray="5 3" strokeWidth="1.5" />}
        {kind === "pace" && average != null && average >= low && average <= high && <line x1={left} x2={width - right} y1={y(average)} y2={y(average)} stroke="#39d679" strokeDasharray="5 3" strokeWidth="1.5" />}
        {selectedValue != null && selectedValue > 0 && <line x1={x(active)} x2={x(active)} y1={top} y2={height - bottom} stroke="var(--fg)" />}
        {buckets.map((bucket, index) => (index === 0 || index === buckets.length - 1 || index % Math.max(1, Math.ceil(buckets.length / 7)) === 0) &&
          <text key={bucket.key} x={x(index)} y={height - 8} textAnchor="middle" fill="var(--subtle)" fontSize="9">
            {bucket.label.includes("–") || /^[A-Za-z]{3} \d{1,2}$/.test(bucket.label) ? bucket.label.split(" ").at(-1) : bucket.label.slice(0, 3)}
          </text>)}
      </svg>
      <input type="range" min={0} max={buckets.length - 1} value={active} onChange={event => setSelected(Number(event.target.value))}
        aria-label={kind === "distance" ? "Explore run distance" : "Explore run pace"} className="sr-only focus:not-sr-only w-full" />
    </div>
  </div>;
}

function DetailRows({ rows }: { rows: [string, string][] }) {
  return <dl className="mt-3 divide-y divide-line border-t border-line text-sm">
    {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-2.5"><dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>)}
  </dl>;
}

export function RunPeriodCharts({ runs, range, until, goal, weeklyGoal }: {
  runs: Entry[]; range: RunPeriod; until: string; goal?: number; weeklyGoal?: number;
}) {
  const { t, locale } = useLanguage();
  const monthly = distanceBuckets(runs, range, until, locale);
  const pace = paceBuckets(runs, range, until, locale);
  const distance = sum(runs);
  const seconds = runs.reduce((n, run) => n + run.durationSeconds, 0);
  const periodName = range === "1M" ? monthName(until.slice(0, 7), locale) : range === "6M" ? t("Last 6 months") :
    range === "1Y" ? until.slice(0, 4) : `${monthly[0]?.label ?? t("All time")} – ${monthly.at(-1)?.label ?? ""}`;
  const fastest = (range === "All time" ? monthly : pace).filter(bucket => bucket.distance > 0)
    .sort((a, b) => a.seconds / a.distance - b.seconds / b.distance)[0];
  const first = pace.find(bucket => bucket.distance > 0);
  const last = [...pace].reverse().find(bucket => bucket.distance > 0);
  const paceChange = first && last && first.key !== last.key ? first.seconds / first.distance - last.seconds / last.distance : null;
  const distanceGoal = weeklyGoal && range !== "All time" ? range === "1M" ? weeklyGoal : weeklyGoal * 52 / 12 : weeklyGoal ? weeklyGoal * 52 / 12 : undefined;
  const averageDistance = distance / Math.max(1, monthly.length);
  const yearly = new Map<string, number>();
  for (const run of runs) {
    const year = localDateKey(run.ranAt).slice(0, 4);
    yearly.set(year, (yearly.get(year) ?? 0) + Number(run.distanceKm));
  }
  return <div className="grid gap-3">
    <section className="min-w-0 bg-surface p-3.5">
      <div className="flex justify-between gap-2"><h2 className="font-semibold">{t("Distance over time")}</h2><span className="text-xs text-muted">km per {range === "1M" ? t("week") : t("month")}</span></div>
      <p className="mt-1 text-xs text-muted">{periodName}{distanceGoal ? ` · ${t("Dashed line")}: ${distanceGoal.toFixed(1)} km ${t("estimated goal")}` : ""}</p>
      <TrendSvg buckets={monthly} kind="distance" goal={distanceGoal} locale={locale} />
      <DetailRows rows={[[t("Total distance"), `${distance.toLocaleString(locale, { maximumFractionDigits: 1 })} km`],
        [t(range === "1M" ? "Weekly average" : "Monthly average"), `${averageDistance.toFixed(1)} km`],
        ...(goal ? [[t(range === "1M" ? "Monthly goal" : range === "6M" ? "6 month goal" : "Yearly goal"), `${Math.round(distance / goal * 100)}% ${t("of")} ${goal.toFixed(1)} km`]] as [string, string][] : []),
        ...(range === "All time" && yearly.size > 1 ? [[t("Yearly totals"), [...yearly].sort(([a], [b]) => a.localeCompare(b))
          .map(([year, km]) => `${year} ${km.toFixed(1)} km`).join(" · ")]] as [string, string][] : [])]} />
    </section>
    <section className="min-w-0 bg-surface p-3.5">
      <div className="flex justify-between gap-2"><h2 className="font-semibold">{t("Pace over time")}</h2><span className="text-xs text-muted">min/km</span></div>
      <p className="mt-1 text-xs text-muted">{t(range === "1M" ? "One point per run" : range === "All time" ? "Average pace every three months" : "Average pace for each month")}</p>
      <TrendSvg buckets={pace} kind="pace" average={distance > 0 ? seconds / distance : undefined} locale={locale} />
      <DetailRows rows={[[t("Average pace"), paceText(seconds, distance) + " /km"],
        [t(range === "1M" ? "Fastest run" : "Fastest month"), fastest ?
          range === "1M" ? paceText(fastest.seconds, fastest.distance) + " /km" : fastest.label : "—"],
        [t(range === "1M" ? "Change this month" : range === "6M" ? "Change in 6 months" : range === "1Y" ? "Change this year" : "Change since start"),
          paceChange == null ? "—" : `${Math.abs(Math.round(paceChange))} s/km ${paceChange > 0 ? t("faster") : t("slower")}`]]} />
    </section>
  </div>;
}
