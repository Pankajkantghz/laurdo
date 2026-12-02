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
  return <div className="running-page">
    {!historyOnly && <header className="running-heading"><div><p className="eyebrow">YOUR RUNNING JOURNAL</p><h1>Running</h1><p>Every effort adds up.</p></div><Button onClick={startNew}><Plus size={17} />Log a run</Button></header>}
    <Feedback error={open ? null : error} loading={loading && !pagination.pageLoading} />
    {!historyOnly && <><section className="running-overview"><div className="running-overview-heading"><div><h2>Your training</h2><p className="training-section-caption">Your running totals at a glance.</p></div><div className="running-period-filter" aria-label="Training period">{[{ id: "7", label: "7 days" }, { id: "30", label: "30 days" }, { id: "all", label: "All time" }].map((item) => <button key={item.id} type="button" aria-pressed={period === item.id} onClick={() => setPeriod(item.id)}>{item.label}</button>)}</div></div><dl className="running-overview-stats"><div className="running-distance-total"><dt>Total distance</dt><dd>{totalDistance.toFixed(1)}<small>km</small></dd></div><div><dt>Runs</dt><dd>{visible.length}</dd></div><div><dt>Duration</dt><dd>{formatRunTime(totalTime)}</dd></div><div><dt>Average pace</dt><dd>{pace ? minutes(Math.round(pace)) : "—"}<small>/km</small></dd></div></dl></section>
    <DailySteps onSaved={() => setStepsRevision((value) => value + 1)} />
    <div className="running-analytics">
    <WeeklyDistance runs={runs} />
    <Card className="mt-5"><CardHeader><CardTitle>Your running trends</CardTitle><p className="text-xs text-muted">{metric === "pace" ? "Lower pace means a faster run. Values are decimal minutes per kilometre." : "Distance for each run in the selected period."}</p></CardHeader><CardContent><div className="mb-4"><Tabs value={metric} onChange={setMetric} tabs={[{ id: "distance", label: "Distance" }, { id: "pace", label: "Pace" }]} /></div><TrendChart label={metric === "pace" ? "Running pace" : "Running distance"} unit={metric === "pace" ? "min/km" : "km"} points={[...visible].sort((a, b) => a.ranAt.localeCompare(b.ranAt)).filter((run) => metric !== "pace" || run.paceSecPerKm != null).map((run) => ({ label: prettyDate(run.ranAt), value: metric === "pace" ? Number(run.paceSecPerKm) / 60 : Number(run.distanceKm) }))} /></CardContent></Card>
    </div>
    <div className="running-step-history"><StepsHistory revision={stepsRevision} /></div></>}
    <div className="running-history-heading"><h2 className="text-xl font-bold tracking-tight">Run history</h2>{visible.length > 0 && <SortControl value={sort} onChange={setSort} label="Sort runs" options={[{ id: "recent", label: "Newest first" }, { id: "oldest", label: "Oldest first" }, { id: "distance", label: "Longest distance" }, { id: "duration", label: "Longest duration" }, { id: "pace", label: "Fastest pace" }]} />}</div>
    <div className="running-feed">{pagination.items.map((run) => <RunCard key={run.id} run={run} longest={Number(run.distanceKm) === longestRun} busy={loading} edit={() => editRun(run)} remove={() => void deleteRun(run)} />)}</div>
    <Pagination {...pagination} label="runs" disabled={loading} />
    {!loading && !error && !visible.length && <Card className="running-empty-card"><CardContent className="running-empty-content"><span className="running-empty-icon"><RunningIcon size={26} /></span><h3 className="mt-3 font-semibold">{historyOnly ? "No runs recorded" : "Make your first mark."}</h3><p className="mt-2 text-sm text-muted">{historyOnly ? "New running activities are logged from Workouts." : "No runs in this period. Log one or choose a wider date range."}</p>{!historyOnly && <Button className="mt-5" onClick={startNew}><Plus size={16} />Log a run</Button>}</CardContent></Card>}
    {workoutEditing && <LogEditor entry={{ id: workoutEditing, kind: "workout" }} onClose={() => setWorkoutEditing(null)} onSaved={() => { setWorkoutEditing(null); void load(); }} />}
    <Dialog className="run-editor-dialog" open={open} onOpenChange={setOpen} title={editing ? "Edit run" : "Log a run"} description="Add distance and duration. Pace is calculated for you.">
      <form className="run-editor-form" onSubmit={submit}>
        <Field label="Distance (km)" type="number" inputMode="decimal" step="0.01" min="0.01" max="9999.99" value={distance} onChange={(event) => setDistance(event.target.value)} placeholder="5.00" required />
        <div className="run-distance-presets" aria-label="Quick distance presets">{[3, 5, 10, 21.1].map((km) => <Button key={km} type="button" aria-pressed={Number(distance) === km} variant="outline" size="sm" onClick={() => setDistance(String(km))}>{km} km</Button>)}</div>
        <div className="run-time-fields"><Field label="Duration (minutes)" type="number" inputMode="numeric" min="0" step="1" value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="30" required /><Field label="Seconds" type="number" inputMode="numeric" min="0" max="59" step="1" value={seconds} onChange={(event) => setSeconds(event.target.value)} required /></div>
        {draftPace > 0 && <div className="run-draft-pace"><span className="text-xs text-muted">Calculated pace</span><strong className="ml-3 text-xl">{minutes(Math.round(draftPace))} <small className="text-xs font-normal">/km</small></strong></div>}
        <details className="run-optional-fields" open={editing ? true : undefined}><summary>Additional details<span>Date & calories</span></summary><div><Field label="Date and time" hint="Leave blank to use the current time." type="datetime-local" value={ranAt} onChange={(event) => setRanAt(event.target.value)} /><Field label="Calories burned (optional)" type="number" inputMode="numeric" min="0" step="1" value={calories} onChange={(event) => setCalories(event.target.value)} placeholder="e.g. 320" /></div></details>
        <Feedback error={error} />
        <div className="run-editor-actions"><Button type="button" variant="outline" disabled={loading} onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={loading}>{loading ? "Saving…" : editing ? "Save changes" : "Save run"}</Button></div>
      </form>
    </Dialog>
  </div>;
};
