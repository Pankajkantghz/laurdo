import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { useToday } from "../../lib/date-context";
import { localDateKey } from "../../lib/dates";
import { prettyDate } from "../../lib/api";
import { paceText } from "./gps-utils";
import { runningWeek, type RunEntry } from "./running-week";

const RouteDialog = lazy(() => import("./RunRouteDialog").then(m => ({ default: m.RunRouteDialog })));

function weeklyGoal(userId?: string) {
  try {
    const goal = JSON.parse(localStorage.getItem("laurdo.training-goals." + userId) ?? "{}").distance;
    if (Number.isFinite(goal) && goal > 0) return goal;
  } catch { /* Use the default when storage is unavailable. */ }
  return 20;
}

export default function RunningHome() {
  const { api, user } = useApi();
  const today = useToday();
  const [entries, setEntries] = useState<RunEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [route, setRoute] = useState<string>();
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    api.request<{ data: { runSummary: { entries: RunEntry[] } } }>("/reports/progress?date=" + today, { signal: controller.signal })
      .then(({ data }) => setEntries([...data.runSummary.entries].sort((a,b) => b.ranAt.localeCompare(a.ranAt))))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [api, today, retry]);

  const { days, week, distance, duration, streak } = runningWeek(entries ?? [], today);
  const goal = weeklyGoal(user?.id);
  const minutes = Math.round(duration / 60);
  const stats = [
    ["Runs", week.length, "this week", "bg-lavender"],
    ["Avg pace", paceText(duration, distance).replace(/^0(?=\d:)/, ""), "min/km", "bg-butter"],
    ["Time", Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0"), "h:mm", "bg-blush"],
    ["Streak", streak, streak === 1 ? "week" : "weeks", "bg-mint"],
  ];
  return <div className="fixed inset-0 flex flex-col bg-canvas">
    <div className="mx-auto w-full max-w-[450px] flex-1 overflow-y-auto px-5 pt-[max(30px,env(safe-area-inset-top))] pb-4">
      <h1 className="text-[28px] font-bold leading-tight tracking-tight">Running</h1>
      {failed ? <p role="alert" className="mt-5">Couldn’t load runs. <button className="text-accent underline" onClick={() => setRetry(n => n + 1)}>Retry</button></p> :
      !entries ? <p role="status" className="mt-5 text-muted">Loading runs…</p> : <>
        <div className="my-3 flex justify-between">
          {days.map(day => {
            const logged = week.some(run => localDateKey(run.ranAt) === day.key);
            return <div key={day.key} aria-current={today === day.key ? "date" : undefined} aria-label={prettyDate(day.key) + (logged ? ", run logged" : "")} className="grid justify-items-center gap-1 text-xs">
              {day.label[0]}<span className={"size-7 rounded-full border-2 " + (logged ? "bg-accent " : "") + (today === day.key ? "border-dashed border-white" : logged ? "border-accent" : "border-white/50")} />
            </div>;
          })}
        </div>
        <section className="rounded-[26px] bg-accent p-5 text-sm text-on-bright">
          This week
          <p className="my-1 text-[clamp(42px,14vw,60px)] font-extrabold leading-none tracking-tight">{Number(distance.toFixed(distance < 1 ? 2 : 1))} km</p>
          <div role="progressbar" aria-label="Weekly distance" aria-valuenow={Math.min(distance, goal)} aria-valuemax={goal} className="mt-3 mb-2 h-2.5 overflow-hidden rounded-full bg-white/45">
            <div className="h-full rounded-full bg-on-bright" style={{ width: Math.min(100, distance / goal * 100) + "%" }} />
          </div>
          of {goal} km goal
        </section>
        <div className="mt-3 grid grid-cols-2 gap-3 text-on-bright">
          {stats.map(([label, value, unit, color]) => <div key={label} className={"rounded-[20px] px-4 py-3 text-sm " + color}>
            {label}<p className="my-1 text-[28px] leading-none font-bold tracking-tight">{value}</p><small className="text-xs">{unit}</small>
          </div>)}
        </div>
        <h2 className="mt-3 mb-2 text-xl font-bold">Recent runs</h2>
        {!entries.length && <p className="text-sm text-muted">No runs yet</p>}
        {entries.slice(0, 2).map(run => {
          const label = new Date(run.ranAt).toLocaleDateString("en", { weekday: "long" });
          const row = <><strong>{label}</strong><span>{Number(run.distanceKm).toFixed(2)} km</span></>;
          const style = "mb-2 flex min-h-12 w-full items-center justify-between rounded-[20px] bg-white px-5 text-sm text-on-bright";
          return run.hasRoute ? <button key={run.id} className={style} onClick={() => setRoute(run.id)}>{row}</button> : <div key={run.id} className={style}>{row}</div>;
        })}
      </>}
    </div>
    <div className="mx-auto w-full max-w-[450px] px-5 pt-2 pb-[max(24px,env(safe-area-inset-bottom))]">
      <Link to="/run-tracker" state={{ fromRunningHome: true }} className="flex min-h-14 items-center justify-center rounded-full bg-accent font-bold text-on-bright">Start run</Link>
    </div>
    {route && <Suspense fallback={null}><RouteDialog id={route} close={() => setRoute(undefined)} /></Suspense>}
  </div>;
}
