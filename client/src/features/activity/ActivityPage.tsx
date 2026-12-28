import { notify } from "../../lib/notifications";
import { useDataRevision } from "../../lib/data-sync";
import { activityTypes, type ActivityType } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { SortControl } from "../../components/common/SortControl";
import { ActivityTable } from "./ActivityTable";
import { Dialog } from "../../components/ui/dialog";
import { usePagination } from "../../lib/use-pagination";
import { Pagination } from "../../components/common/Pagination";
import { ActivityCard, type ActivityEntry as Entry } from "./ActivityCard";
import { LogEditor } from "./LogEditor";
import { useCallback, useEffect, useState } from "react";
import { Layers3, Search } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { Feedback } from "../../components/common/Feedback";



export const ActivityPage = () => {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [viewing, setViewing] = useState<Entry | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async (throwOnError = false) => {
    setLoading(true); setError(null);
      try {
        const [workouts, report] = await Promise.all([
          api.request<{ data: { id: string; title: string; scheduledAt: string; activityType?: ActivityType; distanceKm?: number | null; comments?: string | null; durationSeconds?: number | null; workoutExercises: { exerciseName?: string; exercise?: { name: string } | null; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight: number | null; isBodyweight?: boolean }[] }[] }>("/workouts?status=COMPLETED"),
          api.request<{ data: { runSummary: { entries: { source?: string; id: string; ranAt: string; distanceKm: number; durationSeconds: number }[] } } }>("/reports/progress"),
        ]);
        const activities: Entry[] = [
          ...workouts.data.map((workout): Entry => ({ id: workout.id, date: workout.scheduledAt, title: workout.title, kind: "workout", activityType: workout.activityType, distanceKm: workout.distanceKm ?? undefined, exercises: workout.workoutExercises, comments: workout.comments, durationSeconds: workout.durationSeconds ?? undefined })),
          ...report.data.runSummary.entries.filter((run) => run.source !== "WORKOUT").map((run): Entry => ({ id: run.id, date: run.ranAt, title: "Running", kind: "run", distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds })),
        ];
        setEntries(activities.sort((a, b) => b.date.localeCompare(a.date)));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load activity log");
        if (throwOnError) throw err;
      } finally { setLoading(false); }
  }, [api]);
  useEffect(() => { void load(); }, [load, revision, dataRevision]);
  const remove = async (entry: Entry) => {
    if (!window.confirm(`Delete ${entry.title} from ${prettyDate(entry.date)}? This cannot be undone.`)) return;
    setLoading(true); setError(null);
    try {
      await api.request(`/${entry.kind === "run" ? "runs" : "workouts"}/${entry.id}`, { method: "DELETE" });
      notify.success("Activity deleted.");
      refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not delete log"); setLoading(false); }
  };
  const filtered = entries.filter((entry) => (filter === "all" || (entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM")) === filter) && entry.title.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => sort === "duration" ? (b.durationSeconds ?? -1) - (a.durationSeconds ?? -1) : sort === "distance" ? (b.distanceKm ?? -1) - (a.distanceKm ?? -1) : sort === "title" ? a.title.localeCompare(b.title) : sort === "oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
  const pagination = usePagination(filtered, 7, `${filter}:${sort}:${query}`, () => load(true));
  const visible = pagination.items;
  return <div className="mx-auto w-full min-w-0">
    <header className="mb-7 flex items-center justify-between gap-6 max-md:mb-5"><div><h1 className="text-[27px] font-semibold tracking-[-.045em] md:text-[30px]">Activities</h1><p className="mt-2 text-[13px] leading-[1.7] text-subtle">Your gym sessions, runs, rides, walks, and more.</p></div></header>
    <div className="mb-5 flex min-w-0 flex-nowrap items-center justify-between gap-4 border-b border-line pb-5 max-md:flex-col max-md:items-start max-md:gap-3"><div className="flex w-full min-w-0 max-w-full flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain py-0.5 md:w-auto *:inline-flex *:shrink-0 *:items-center *:justify-center *:gap-2 *:min-h-10.5 *:rounded-full *:border *:border-line *:bg-transparent *:px-3 *:py-2.25 *:text-xs *:font-normal *:leading-normal *:text-muted *:hover:bg-soft *:hover:text-ink *:aria-pressed:border-moss *:aria-pressed:bg-action *:aria-pressed:font-medium *:aria-pressed:text-on-bright *:aria-pressed:hover:bg-action-hover *:aria-pressed:hover:text-on-bright *:focus-visible:outline-2 *:focus-visible:outline-offset-[-3px] *:focus-visible:outline-moss *:[&>svg]:block *:[&>svg]:size-5 *:[&>svg]:shrink-0 *:[&>svg]:text-inherit max-md:*:min-h-11 max-md:*:[&>svg]:size-4.5" aria-label="Filter activity">{[{ id: "all", label: "All" }, ...activityTypes].map((item) => <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.id === "all" ? <Layers3 size={14} aria-hidden="true" /> : <ActivityTypeIcon type={item.id} size={14} />}{item.label}<span className="rounded bg-soft px-1.5 py-0.5 text-[10px] text-subtle">{entries.filter((entry) => item.id === "all" || (entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM")) === item.id).length}</span></button>)}</div><div className="w-full min-w-0 shrink-0 md:w-auto"><SortControl value={sort} onChange={setSort} label="Sort activities" options={[{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Oldest first" }, { id: "title", label: "Name A–Z" }, { id: "duration", label: "Longest duration" }, { id: "distance", label: "Longest distance" }]} /></div></div>

    <div className="mb-5 flex items-center justify-between gap-4 max-md:mb-3.5 max-md:gap-3"><label className="flex min-h-10.5 w-full max-w-85 items-center gap-2.5 rounded-lg border border-line px-3 text-subtle focus-within:border-moss max-md:max-w-none"><Search size={17} aria-hidden="true" /><input className="h-10 min-w-0 w-full border-0 bg-transparent text-xs text-ink outline-none" type="search" aria-label="Search activities" placeholder="Search activities" value={query} onChange={event => setQuery(event.target.value)} /></label><span className="whitespace-nowrap text-[11px] text-subtle">{filtered.length} {filtered.length === 1 ? "activity" : "activities"}</span></div>
    <Feedback error={error} loading={loading && !pagination.pageLoading} />
    {visible.length > 0 && <ActivityTable entries={visible} busy={loading} sort={sort} changeSort={setSort} view={setViewing} edit={setEditing} remove={(entry) => void remove(entry)} />}
    {!loading && !error && !visible.length && <div className="flex flex-col items-center rounded-2xl border border-line bg-surface px-5 py-11 text-center md:px-6 md:py-16"><span className="grid size-16 place-items-center rounded-full bg-accent-soft text-moss">{filter === "all" ? <Layers3 size={28} /> : <ActivityTypeIcon type={filter} size={28} />}</span><h2 className="mt-6 text-lg font-semibold">{query.trim() ? "No matching activities" : filter === "all" ? "Your training story starts here" : `No ${activityTypes.find((item) => item.id === filter)?.label.toLowerCase() ?? "matching"} activities yet`}</h2><p className="mt-2.5 max-w-82.5 text-[13px] leading-[1.7] text-subtle">{query.trim() ? "Try another activity name." : filter === "all" ? "Your completed sessions will appear here." : `Your completed ${activityTypes.find((item) => item.id === filter)?.label.toLowerCase() ?? "activity"} sessions will appear here.`}{!query.trim() && " Log a session in Workouts to get started."}</p></div>}
    <Pagination {...pagination} label="activities" disabled={loading} />
    <Dialog open={Boolean(viewing)} onOpenChange={(open) => { if (!open) setViewing(null); }} title="Activity details">{viewing && <ActivityCard entry={viewing} busy={loading} edit={() => { setEditing(viewing); setViewing(null); }} remove={() => { void remove(viewing); setViewing(null); }} />}</Dialog>
    {editing && <LogEditor entry={editing} onClose={() => setEditing(null)} onSaved={(workout) => {
      setEditing(null);
      refresh();
      if (workout) setViewing({
        id: workout.id,
        date: workout.scheduledAt,
        title: workout.title,
        kind: workout.activityType === "RUN" ? "run" : "workout",
        activityType: (workout.activityType ?? "GYM") as ActivityType,
        distanceKm: Number(workout.distanceKm ?? 0),
        durationSeconds: workout.durationSeconds ?? undefined,
        comments: workout.comments,
        exercises: workout.workoutExercises.map((item) => ({
          exerciseName: item.exerciseName ?? item.exercise?.name ?? "Exercise",
          sets: item.sets,
          reps: item.reps,
          measurementType: item.measurementType,
          weight: item.weight == null ? null : Number(item.weight),
          isBodyweight: item.isBodyweight,
        })),
      });
    }} />}
  </div>;
};
