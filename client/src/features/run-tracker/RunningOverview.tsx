import { Link } from "react-router-dom";
import { localDateKey } from "../../lib/dates";
import { prettyDate } from "../../lib/api";
import { clockText, paceText } from "./gps-utils";

import { runningWeek, type RunEntry } from "./running-week";
import "./run-theme.css";
export function RunningOverview({ entries, until, onRoute }: { entries: RunEntry[]; until: string; onRoute: (run: RunEntry) => void }) {
  const { days, week, distance, duration, streak } = runningWeek(entries, until);
  return <section className="run-theme space-y-3 p-5">
    <div className="run-feature p-5">
      <div className="text-xs font-semibold">This week</div>
      <div className="mt-1 text-4xl font-extrabold tabular-nums">{distance.toFixed(2)} <span className="text-xl">km</span></div>
      <div className="mt-3 flex justify-between">
        {days.map(day => <div key={day.key} className="flex flex-col items-center gap-1 text-[11px]">
          <span>{day.label}</span><span className={"grid size-7 place-items-center " + (week.some(run => localDateKey(run.ranAt) === day.key) ? "bg-action text-on-bright" : "bg-white/10")}>{Number(day.key.slice(-2))}</span>
        </div>)}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2.5">
      {[["Runs", String(week.length)], ["Average pace", paceText(duration, distance) + " /km"], ["Time", clockText(duration)], ["Streak", streak + (streak === 1 ? " week" : " weeks")]].map(([label, value]) =>
        <div key={label} className="run-metric run-rule border-b py-3"><p className="run-muted text-xs uppercase">{label}</p><p className="mt-1 text-xl font-bold">{value}</p></div>)}
    </div>
    <Link to="/run-tracker" state={{ returnTo: "/insights/runs" }} className="run-primary flex min-h-12 items-center justify-center px-5 font-bold">Start run</Link>
    <h2 className="pt-2 text-lg font-semibold">Recent runs</h2>
    {entries.length ? [...entries].sort((a, b) => b.ranAt.localeCompare(a.ranAt)).slice(0, 10).map(run =>
      <button type="button" key={run.id} onClick={() => onRoute(run)} className="run-rule flex w-full min-h-12 items-center justify-between gap-2 border-b py-2">
        <span className="text-sm">{prettyDate(run.ranAt)}</span><strong className="text-sm">{Number(run.distanceKm).toFixed(2)} km</strong>
        <span className="text-xs font-semibold text-accent">Details</span>
      </button>) : <p className="text-sm text-muted">No runs recorded yet.</p>}
  </section>;
}
