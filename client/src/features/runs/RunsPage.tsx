import { RunningIcon } from "../../components/common/RunningIcon";
import { notify } from "../../lib/notifications";
import { LogEditor } from "../activity/LogEditor";
import { useDataRevision } from "../../lib/data-sync";
import { SortControl } from "../../components/common/SortControl";
import { usePagination } from "../../lib/use-pagination";
import { Pagination } from "../../components/common/Pagination";
import { StepsHistory } from "./StepsHistory";
import { DailySteps } from "./DailySteps";
import { RunCard, formatRunTime, type Run } from "./RunCard";
import { WeeklyDistance } from "./WeeklyDistance";
import { TrendChart } from "../../components/common/TrendChart";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { Feedback } from "../../components/common/Feedback";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Dialog } from "../../components/ui/dialog";
import { Tabs } from "../../components/ui/tabs";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";


type Report = { runSummary: { runsCount: number; totalDistanceKm: number; totalDurationSeconds: number; totalCaloriesBurned: number; averagePaceSecPerKm: number | null; entries: Run[] } };

export const RunsPage = ({ historyOnly = false, until }: { historyOnly?: boolean; until?: string } = {}) => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const [stepsRevision, setStepsRevision] = useState(0);
  const [workoutEditing, setWorkoutEditing] = useState<string | null>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [distance, setDistance] = useState("");
  const [duration, setDuration] = useState("");
  const [seconds, setSeconds] = useState("0");
  const [editing, setEditing] = useState<Run | null>(null);
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState(historyOnly ? "all" : "30");
  const [metric, setMetric] = useState("distance");
  const [sort, setSort] = useState("recent");
  const [calories, setCalories] = useState("");
  const [ranAt, setRanAt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (throwOnError = false) => {
    setLoading(true); setError(null);
    try { const report = await api.request<{ data: Report }>(until ? `/reports/progress?date=${encodeURIComponent(until)}` : "/reports/progress"); setRuns(report.data.runSummary.entries); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load runs"); if (throwOnError) throw err; }
    finally { setLoading(false); }
  }, [api, until]);
  useEffect(() => { void load(); }, [load, dataRevision]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (Number(duration) * 60 + Number(seconds) <= 0) { setError("Enter a duration greater than zero."); return; }
    setLoading(true); setError(null);
    try {
      await api.request(editing ? `/runs/${editing.id}` : "/runs", { method: editing ? "PATCH" : "POST", body: JSON.stringify({ distanceKm: Number(distance), durationSeconds: Number(duration) * 60 + Number(seconds), caloriesBurned: calories ? Number(calories) : null, ranAt: ranAt ? new Date(ranAt).toISOString() : undefined }) });
      setOpen(false); setSeconds("0"); setDistance(""); setDuration(""); setCalories(""); setRanAt(""); notify.success(editing ? "Run updated." : "Run recorded."); setEditing(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not record run"); }
    finally { setLoading(false); }
  };
  const startNew = () => { setEditing(null); setDistance(""); setDuration(""); setSeconds("0"); setCalories(""); setRanAt(""); setError(null); setOpen(true); };
  const editRun = (run: Run) => {
    if (run.source === "WORKOUT") { setWorkoutEditing(run.id); return; }
    setEditing(run); setDistance(String(run.distanceKm));
    setDuration(String(Math.floor(run.durationSeconds / 60))); setSeconds(String(run.durationSeconds % 60));
    setCalories(run.caloriesBurned == null ? "" : String(run.caloriesBurned));
    const date = new Date(run.ranAt);
    setRanAt(new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16));
    setError(null); setOpen(true);
  };
  const deleteRun = async (run: Run) => {
    if (!window.confirm(`Delete the run from ${prettyDate(run.ranAt)}? This cannot be undone.`)) return;
    setLoading(true); setError(null);
    try { await api.request(`/${run.source === "WORKOUT" ? "workouts" : "runs"}/${run.id}`, { method: "DELETE" }); notify.success("Run deleted."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not delete run"); }
    finally { setLoading(false); }
  };
  const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (period === "7" ? 6 : 29));
  const visible = runs.filter((run) => period === "all" || new Date(run.ranAt) >= cutoff);
  const totalDistance = visible.reduce((sum, run) => sum + Number(run.distanceKm), 0);
  const totalTime = visible.reduce((sum, run) => sum + run.durationSeconds, 0);
  const pace = totalDistance ? totalTime / totalDistance : null;
  const draftPace = Number(distance) > 0 ? (Number(duration) * 60 + Number(seconds)) / Number(distance) : 0;
  const sortedRuns = [...visible].sort((a, b) => sort === "distance" ? Number(b.distanceKm) - Number(a.distanceKm) : sort === "duration" ? b.durationSeconds - a.durationSeconds : sort === "pace" ? (a.paceSecPerKm ?? Infinity) - (b.paceSecPerKm ?? Infinity) : sort === "oldest" ? a.ranAt.localeCompare(b.ranAt) : b.ranAt.localeCompare(a.ranAt));
  const pagination = usePagination(sortedRuns, 6, `${period}:${sort}`, () => load(true));
  const longestRun = visible.length ? Math.max(...visible.map((run) => Number(run.distanceKm))) : 0;
  return <div className="w-full min-w-0 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-moss">
    {!historyOnly && <header className="mb-7 flex items-center justify-between gap-4 max-md:flex-wrap"><div><p className="text-[10px] font-[650] tracking-[.13em] text-muted">YOUR RUNNING JOURNAL</p><h1 className="mt-2.5 text-[28px] font-semibold tracking-[-.045em]">Running</h1><p className="mt-2 text-[13px] text-muted">Every effort adds up.</p></div><Button className="px-3 text-xs" onClick={startNew}><Plus size={17} />Log a run</Button></header>}
    <Feedback error={open ? null : error} loading={loading && !pagination.pageLoading} />
    {!historyOnly && <><section className="my-6 rounded-2xl border border-line bg-surface p-6 max-md:px-4.5 max-md:py-5"><div className="mb-5.5 flex items-center justify-between gap-4.5 max-md:flex-col max-md:items-start max-md:gap-3"><div><h2 className="text-[15px] font-semibold">Your training</h2><p className="mt-1 text-xs text-muted">Your running totals at a glance.</p></div><div className="flex w-full shrink-0 gap-1 rounded-[10px] bg-soft p-1" aria-label="Training period">{[{ id: "7", label: "7 days" }, { id: "30", label: "30 days" }, { id: "all", label: "All time" }].map((item) => <button className="min-h-10 flex-1 rounded-md px-2 text-xs text-muted aria-pressed:bg-surface aria-pressed:font-semibold aria-pressed:text-moss aria-pressed:shadow-sm" key={item.id} type="button" aria-pressed={period === item.id} onClick={() => setPeriod(item.id)}>{item.label}</button>)}</div></div><dl className="grid grid-cols-4 gap-3 max-md:grid-cols-2 max-md:gap-2.5">{[{ label: "Total distance", value: <>{totalDistance.toFixed(1)}<small className="ml-1.5 text-xs font-normal text-muted">km</small></> }, { label: "Runs", value: visible.length }, { label: "Duration", value: formatRunTime(totalTime) }, { label: "Average pace", value: <>{pace ? minutes(Math.round(pace)) : "—"}<small className="ml-1.5 text-xs font-normal text-muted">/km</small></> }].map((stat, index) => <div className="min-w-0 rounded-xl border border-line p-5 max-md:px-3.5 max-md:py-4" key={stat.label}><dt className="text-xs text-muted">{stat.label}</dt><dd className={`mt-3.5 text-[clamp(24px,2.4vw,32px)] font-semibold leading-tight tracking-[-.035em] tabular-nums max-md:text-[25px] ${index === 0 ? "text-moss" : ""}`}>{stat.value}</dd></div>)}</dl></section>
    <DailySteps onSaved={() => setStepsRevision((value) => value + 1)} />
    <div className="grid min-w-0 grid-cols-1 items-stretch gap-6 lg:grid-cols-2 max-md:gap-4.5">
    <WeeklyDistance runs={runs} />
    <Card className="m-0 min-w-0 rounded-2xl"><CardHeader><CardTitle className="text-base">Your running trends</CardTitle><p className="text-xs text-muted">{metric === "pace" ? "Lower pace means a faster run. Values are decimal minutes per kilometre." : "Distance for each run in the selected period."}</p></CardHeader><CardContent><div className="mb-4 [&_[role=tablist]]:min-h-10"><Tabs value={metric} onChange={setMetric} tabs={[{ id: "distance", label: "Distance" }, { id: "pace", label: "Pace" }]} /></div><div className="[&_svg]:max-h-55"><TrendChart label={metric === "pace" ? "Running pace" : "Running distance"} unit={metric === "pace" ? "min/km" : "km"} points={[...visible].sort((a, b) => a.ranAt.localeCompare(b.ranAt)).filter((run) => metric !== "pace" || run.paceSecPerKm != null).map((run) => ({ label: prettyDate(run.ranAt), value: metric === "pace" ? Number(run.paceSecPerKm) / 60 : Number(run.distanceKm) }))} /></div></CardContent></Card>
    </div>
    <div className="mt-6"><StepsHistory className="mb-0" revision={stepsRevision} /></div></>}
    <div className={`${historyOnly ? "mt-0" : "mt-8"} mb-5 flex items-center justify-between gap-4 max-md:flex-wrap max-md:gap-3`}><h2 className="text-[19px] font-semibold">Run history</h2>{visible.length > 0 && <SortControl value={sort} onChange={setSort} label="Sort runs" options={[{ id: "recent", label: "Newest first" }, { id: "oldest", label: "Oldest first" }, { id: "distance", label: "Longest distance" }, { id: "duration", label: "Longest duration" }, { id: "pace", label: "Fastest pace" }]} />}</div>
    <div className="grid grid-cols-2 gap-5 max-md:grid-cols-1 max-md:gap-4">{pagination.items.map((run) => <RunCard key={run.id} run={run} longest={Number(run.distanceKm) === longestRun} busy={loading} edit={() => editRun(run)} remove={() => void deleteRun(run)} />)}</div>
    <Pagination {...pagination} label="runs" disabled={loading} />
    {!loading && !error && !visible.length && <Card className="rounded-2xl"><CardContent className="flex flex-col items-center justify-center p-8 px-5 text-center md:px-6 md:py-10"><span className="mb-1.5 grid size-13.5 place-items-center rounded-full bg-soft text-muted"><RunningIcon size={26} /></span><h3 className="mt-3 text-[17px] font-semibold">{historyOnly ? "No runs recorded" : "Make your first mark."}</h3><p className="mt-2 max-w-85 text-[13px] leading-[1.7] text-muted">{historyOnly ? "New running activities are logged from Workouts." : "No runs in this period. Log one or choose a wider date range."}</p>{!historyOnly && <Button className="mt-5" onClick={startNew}><Plus size={16} />Log a run</Button>}</CardContent></Card>}
    {workoutEditing && <LogEditor entry={{ id: workoutEditing, kind: "workout" }} onClose={() => setWorkoutEditing(null)} onSaved={() => { setWorkoutEditing(null); void load(); }} />}
    <Dialog className="max-w-120 rounded-[18px] p-6 max-md:rounded-2xl max-md:p-5 [&>div:first-child>div>p]:text-xs [&>div:first-child>div>p]:leading-[1.7]" open={open} onOpenChange={setOpen} title={editing ? "Edit run" : "Log a run"} description="Add distance and duration. Pace is calculated for you.">
      <form className="flex flex-col gap-5 [&_.input]:h-11.5 [&_.input]:min-h-11.5 [&_.input]:rounded-[9px] [&_.input]:text-base [&_input[type=number]]:appearance-none [&_input[type=number]::-webkit-inner-spin-button]:appearance-none [&_input[type=number]::-webkit-outer-spin-button]:appearance-none" onSubmit={submit}>
        <Field label="Distance (km)" type="number" inputMode="decimal" step="0.01" min="0.01" max="9999.99" value={distance} onChange={(event) => setDistance(event.target.value)} placeholder="5.00" required />
        <div className="-mt-2 grid grid-cols-4 gap-2">{[3, 5, 10, 21.1].map((km) => <Button className="min-h-11 rounded-lg px-1.5 text-[11px] aria-pressed:border-moss aria-pressed:bg-accent-soft aria-pressed:text-moss" key={km} type="button" aria-pressed={Number(distance) === km} variant="outline" size="sm" onClick={() => setDistance(String(km))}>{km} km</Button>)}</div>
        <div className="grid grid-cols-2 gap-3"><Field label="Duration (minutes)" type="number" inputMode="numeric" min="0" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="30" required /><Field label="Seconds" type="number" inputMode="numeric" min="0" max="59" step="1" value={seconds} onChange={(event) => setSeconds(event.target.value)} required /></div>
        {draftPace > 0 && <div className="flex items-center justify-between gap-4 rounded-[9px] bg-soft px-3.5 py-3"><span className="text-xs text-muted">Calculated pace</span><strong className="text-lg">{minutes(Math.round(draftPace))} <small className="text-xs font-normal">/km</small></strong></div>}
        <details className="border-t border-line pt-1" open={editing ? true : undefined}><summary className="min-h-11 cursor-pointer py-3.5 text-xs font-medium [&>span]:float-right [&>span]:text-[10px] [&>span]:font-normal [&>span]:text-muted">Additional details<span>Date & calories</span></summary><div className="flex flex-col gap-4 pt-2.5"><Field label="Date and time" hint="Leave blank to use the current time." type="datetime-local" value={ranAt} onChange={(event) => setRanAt(event.target.value)} /><Field label="Calories burned (optional)" type="number" inputMode="numeric" min="0" step="1" value={calories} onChange={(event) => setCalories(event.target.value)} placeholder="e.g. 320" /></div></details>
        <Feedback error={error} />
        <div className="grid grid-cols-[1fr_1.4fr] gap-3 border-t border-line pt-4"><Button type="button" variant="outline" disabled={loading} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={loading}>{loading ? "Saving…" : editing ? "Save changes" : "Save run"}</Button></div>
      </form>
    </Dialog>
  </div>;
};
