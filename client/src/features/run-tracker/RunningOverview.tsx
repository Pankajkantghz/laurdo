import { Link } from "react-router-dom";
import { localDateKey } from "../../lib/dates";
import { prettyDate } from "../../lib/api";
import { clockText, paceText } from "./gps-utils";

import { runningWeek, type RunEntry } from "./running-week";
export function RunningOverview({ entries, until, onRoute }: { entries: RunEntry[]; until: string; onRoute: (id: string) => void }) {
  const { days, week, distance, duration, streak } = runningWeek(entries, until);
  return <section className="space-y-3">
    <div className="rounded-[22px] bg-[#ff895b] p-5 text-[#202027]">
      <div className="text-xs font-semibold">This week</div>
      <div className="mt-1 text-4xl font-extrabold tabular-nums">{distance.toFixed(2)} <span className="text-xl">km</span></div>
      <div className="mt-3 flex justify-between">
        {days.map(day => <div key={day.key} className="flex flex-col items-center gap-1 text-[11px]">
          <span>{day.label}</span><span className={"grid size-7 place-items-center rounded-full " + (week.some(run => localDateKey(run.ranAt) === day.key) ? "bg-[#202027] text-white" : "bg-black/10")}>{Number(day.key.slice(-2))}</span>
        </div>)}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2.5 text-[#202027]">
      {[["Runs", String(week.length), "#d5c8ff"], ["Average pace", paceText(duration, distance) + " /km", "#f9dc99"], ["Time", clockText(duration), "#f6c3d6"], ["Streak", streak + (streak === 1 ? " week" : " weeks"), "#bfead4"]].map(([label, value, color]) =>
        <div key={label} className="rounded-[18px] p-4" style={{ backgroundColor: color }}><p className="text-xs">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}
    </div>
    <Link to="/run-tracker" className="flex min-h-12 items-center justify-center rounded-full bg-[#ff895b] px-5 font-bold text-[#202027]">Start run</Link>
    <h2 className="pt-2 text-lg font-semibold">Recent runs</h2>
    {entries.length ? [...entries].sort((a, b) => b.ranAt.localeCompare(a.ranAt)).slice(0, 10).map(run =>
      <div key={run.id} className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-surface px-4 py-2">
        <span className="text-sm">{prettyDate(run.ranAt)}</span><strong className="text-sm">{Number(run.distanceKm).toFixed(2)} km</strong>
        {run.hasRoute && <button className="min-h-10 rounded-full bg-accent-soft px-3 text-xs font-semibold text-moss" onClick={() => onRoute(run.id)}>View route</button>}
      </div>) : <p className="text-sm text-muted">No runs recorded yet.</p>}
  </section>;
}
