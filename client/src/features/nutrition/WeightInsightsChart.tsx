import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { formatWeight, fromKg, weightUnit } from "./weight-units";

type WeightEntry = { id: string; date: string; weightKg: number };
const ranges = ["1W", "1M", "1Y", "5Y", "All"] as const;
const days = [7, 30, 365, 1826, Infinity];
const dateLabel = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

export const WeightInsightsChart = ({ endDate }: { endDate: string }) => {
  const { api, user } = useApi();
  const unit = weightUnit(user?.id);
  const [entries, setEntries] = useState<WeightEntry[]>([]);
  const [range, setRange] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    api.request<{ data: WeightEntry[] }>("/weights").then(result => { if (active) setEntries(result.data); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load weight history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, user?.id, attempt]);
  const shown = useMemo(() => {
    const end = new Date(`${endDate}T12:00:00Z`).getTime();
    const cutoff = end - (days[range] - 1) * 86400000;
    return entries.filter(entry => {
      const time = new Date(`${entry.date}T12:00:00Z`).getTime();
      return time <= end && (range === 4 || time >= cutoff);
    }).sort((a, b) => a.date.localeCompare(b.date));
  }, [entries, endDate, range]);
  const graph = useMemo(() => {
    if (!shown.length) return null;
    const values = shown.map(entry => fromKg(entry.weightKg, unit));
    const lo = Math.min(...values), hi = Math.max(...values);
    const padding = Math.max((hi - lo) * 0.15, unit === "kg" ? 0.5 : 1);
    const min = lo - padding, max = hi + padding;
    const times = shown.map(entry => new Date(`${entry.date}T12:00:00Z`).getTime());
    const first = times[0], last = times.at(-1)!;
    return { min, max, points: values.map((value, i) => ({
      x: first === last ? 185 : 43 + (times[i] - first) / (last - first) * 272,
      y: 140 - (value - min) / (max - min) * 124,
    })) };
  }, [shown, unit]);
  const picked = shown.find(entry => entry.id === selected) ?? shown.at(-1);
  return <section className="grid gap-3 rounded-[22px] bg-surface p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-bold">Weight history</h2>
      <Link to="/nutrition/weight" state={{ from: "/insights/nutrition" }} className="text-xs font-semibold text-action">Measurements</Link></div>
    <p className="text-xs text-muted">Weight over time · independent of meal filters</p>
    <div className="flex gap-1" role="group" aria-label="Weight chart range">{ranges.map((value, index) =>
      <button key={value} type="button" aria-pressed={range === index} onClick={() => { setRange(index); setSelected(null); }}
        className={`min-h-10 flex-1 rounded-full text-xs font-semibold ${range === index ? "bg-action/15 text-action" : "text-muted hover:bg-canvas"}`}>{value}</button>)}</div>
    {loading ? <p role="status" className="text-xs text-muted">Loading weight history…</p> :
      error ? <div className="grid gap-2"><p role="alert" className="text-xs text-muted">{error}</p><button type="button" onClick={() => setAttempt(n => n + 1)} className="text-left text-xs text-action">Try again</button></div> :
      !graph ? <p className="rounded-xl bg-canvas p-4 text-sm text-muted">No weight entries in this period. <Link to="/nutrition/weight/add" state={{ from: "/insights/nutrition" }} className="font-semibold text-action underline">Log weight</Link></p> : <>
        {picked && <p className="text-sm" aria-live="polite"><strong className="text-lg">{formatWeight(picked.weightKg, unit)}</strong> <span className="text-xs text-muted">· {dateLabel(picked.date)}</span></p>}
        <svg viewBox="0 0 330 160" className="w-full" role="group" aria-label="Weight trend">
          {[0, 0.5, 1].map(tick => <g key={tick}>
            <line x1="43" x2="315" y1={140 - tick * 124} y2={140 - tick * 124} stroke="var(--line)" />
            <text x="37" y={144 - tick * 124} textAnchor="end" fill="var(--subtle)" fontSize="10">{(graph.min + (graph.max - graph.min) * tick).toFixed(1)}</text>
          </g>)}
          <polyline points={graph.points.map(point => `${point.x},${point.y}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
          {graph.points.map((point, index) => <g key={shown[index].id} role="button" tabIndex={0}
            aria-label={`${dateLabel(shown[index].date)}: ${formatWeight(shown[index].weightKg, unit)}`}
            onClick={() => setSelected(shown[index].id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(shown[index].id); } }}>
            <circle cx={point.x} cy={point.y} r="9" fill="transparent" />
            <circle cx={point.x} cy={point.y} r={picked?.id === shown[index].id ? 4.5 : 3} fill="var(--accent)" />
          </g>)}
        </svg>
        <div className="flex justify-between gap-2 text-[11px] text-muted"><span>{dateLabel(shown[0].date)}</span><span>{dateLabel(shown.at(-1)!.date)}</span></div>
      </>}
  </section>;
};
