import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { localDateKey } from "../../lib/dates";
import { ShareActivity } from "../sharing/ShareActivity";
import { Bookmark, CalendarPlus, Check, MoreHorizontal, Pencil, Play, Trash2 } from "lucide-react";
import { prettyDate, todayKey } from "../../lib/api";
import { activityLabel } from "../../lib/activity-types";
import type { Workout } from "./WorkoutsPage";
import { TrainingSessionCard } from "./TrainingSessionCard";
import type { ExerciseOption } from "./WorkoutForm";

export const WorkoutCard = ({ workout, busy, view, edit, reuse, save, complete, remove, start, exercisesCatalog = [], compact = false, missed = false }: { workout: Workout; busy: boolean; view: () => void; edit: () => void; reuse: () => void; save: () => void; complete: () => void; remove: () => void; start: () => void; exercisesCatalog?: ExerciseOption[]; compact?: boolean; missed?: boolean }) => {
  const canComplete = workout.status === "PENDING" && localDateKey(workout.scheduledAt) <= todayKey();
  const gym = !workout.activityType || workout.activityType === "GYM";
  const exercises = workout.workoutExercises;
  const stats = gym ? [
    { label: "Exercises", value: exercises.length, unit: "" },
    { label: "Sets", value: exercises.reduce((sum, item) => sum + item.sets, 0), unit: "" },
    { label: "Duration", value: workout.durationSeconds == null ? "—" : workout.durationSeconds >= 3600 ? `${Math.floor(workout.durationSeconds / 3600)}h ${Math.floor(workout.durationSeconds % 3600 / 60)}m` : `${Math.floor(workout.durationSeconds / 60)}m ${Math.floor(workout.durationSeconds % 60)}s`, unit: "" },
  ] : [
    { label: workout.activityType === "YOGA" ? "Activity" : "Distance", value: workout.activityType === "YOGA" ? "Yoga" : workout.distanceKm == null ? "—" : Number(workout.distanceKm).toFixed(2), unit: workout.activityType === "YOGA" || workout.distanceKm == null ? "" : "km" },
    { label: "Duration", value: workout.durationSeconds == null ? "—" : Math.round(workout.durationSeconds / 60), unit: workout.durationSeconds == null ? "" : "min" },
  ];
  const exerciseSets = (item: Workout["workoutExercises"][number]) => item.setEntries?.length
    ? item.setEntries.map((set, index) => `${item.measurementType === "TIME" ? `${set.reps} sec${set.isBodyweight || set.weight != null ? ` · ${exerciseWeightLabel(set)}` : ""}` : `Set ${index + 1}: ${exerciseWeightLabel(set)} × ${set.reps}`}${set.isCompleted ? " ✓" : ""}`).join(" · ")
    : `${item.sets} × ${item.reps} ${item.measurementType === "TIME" ? "sec" : "reps"} · ${exerciseWeightLabel(item)}`;
  const shareText = [workout.title, `${activityLabel(workout.activityType)} · ${prettyDate(workout.scheduledAt)}`, ...(workout.distanceKm == null ? [] : [`Distance: ${workout.distanceKm} km`]), ...(workout.durationSeconds == null ? [] : [`Duration: ${Math.floor(workout.durationSeconds / 60)}m ${workout.durationSeconds % 60}s`]), ...exercises.map((item, index) => `${index + 1}. ${item.exerciseName} — ${exerciseSets(item)}${item.restSeconds ? ` · Rest ${item.restSeconds}s` : ""}`), "Logged with Laurdo"].join("\n");
  if (compact) {
    const scheduledDate = new Date(workout.scheduledAt);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const relativeDate = localDateKey(scheduledDate) === todayKey()
      ? "Today"
      : localDateKey(scheduledDate) === localDateKey(tomorrow)
        ? "Tomorrow"
        : new Intl.DateTimeFormat([], { month: "short", day: "numeric" }).format(scheduledDate);
    const scheduledLabel = `${relativeDate} · ${scheduledDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
    const setCount = exercises.reduce((sum, item) => sum + item.sets, 0);
    const summary = gym ? `${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"} · ${setCount} ${setCount === 1 ? "set" : "sets"}` : workout.durationSeconds == null ? activityLabel(workout.activityType) : `${Math.round(workout.durationSeconds / 60)} min`;
    return <article className="flex min-w-0 items-center gap-2 overflow-hidden border-b border-line py-3 text-ink">
    <button type="button" onClick={view} aria-label={`View scheduled workout ${workout.title}`} className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 px-1 text-left transition-colors hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent">
      <span className="grid size-10 shrink-0 place-items-center bg-surface text-accent"><ActivityTypeIcon type={workout.activityType ?? "GYM"} size={19} /></span>
      <span className="min-w-0 flex-1"><strong className="block truncate text-sm font-semibold">{workout.title}</strong><small className="mt-0.5 block whitespace-normal text-[11px] leading-4 text-muted">{scheduledLabel}</small><small className="block text-[10px] leading-4 text-muted">{summary}</small></span>
    </button>
    <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`Actions for ${workout.title}`}>
      <button type="button" title="Start workout" aria-label={`Start ${workout.title}`} disabled={busy || !gym || !exercises.length || exercises.some(item => !item.exerciseId)} onClick={start} className="grid size-10 shrink-0 place-items-center bg-action text-on-bright hover:bg-action-hover disabled:bg-soft disabled:text-muted disabled:opacity-40"><Play size={14} fill="currentColor" aria-hidden="true" /></button>
      <button type="button" title={missed ? "Reschedule workout" : "Edit workout"} aria-label={`${missed ? "Reschedule" : "Edit"} ${workout.title}`} disabled={busy} onClick={edit} className={`grid size-10 shrink-0 place-items-center rounded-lg disabled:opacity-40 ${missed ? "text-accent hover:bg-accent-soft" : "text-muted hover:bg-soft hover:text-ink"}`}>{missed ? <CalendarPlus size={16} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}</button>
      <button type="button" title="Delete workout" aria-label={`Delete ${workout.title}`} disabled={busy} onClick={remove} className="grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"><Trash2 size={16} aria-hidden="true" /></button>
    </div>
    </article>;
  }
  const menuItem = (label: string, icon: React.ReactNode, action: () => void, className = "") => <button type="button" disabled={busy} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); action(); }} className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40 ${className}`}>{icon}{label}</button>;
  return <>
    {workout.status === "COMPLETED" && <TrainingSessionCard workout={workout} busy={busy} view={view} edit={edit} reuse={reuse} save={save} remove={remove} shareText={shareText} exercisesCatalog={exercisesCatalog} />}
    <article className={`${workout.status === "COMPLETED" ? "max-md:hidden" : ""} grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(280px,340px)] items-center gap-x-8 gap-y-3.5 rounded-[10px] border border-line bg-surface px-6 pt-5.5 pb-4 max-md:grid-cols-1 max-md:gap-3 max-md:rounded-xl max-md:px-4 max-md:py-3.5`}>
    <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:block"><ActivityTypeIcon type={workout.activityType ?? "GYM"} size={19} /></span><div className="min-w-0 flex-1"><h2 className="wrap-break-word text-[16px] font-semibold leading-tight tracking-[-.02em]"><button className="text-left hover:text-accent" type="button" onClick={view}>{workout.title}</button></h2><p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] leading-4 text-muted">{prettyDate(workout.scheduledAt)}<span aria-hidden="true">·</span>{new Date(workout.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p></div>
      <details className="group relative shrink-0"><summary className="grid size-10 cursor-pointer list-none place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden" aria-label={`More actions for ${workout.title}`} title="More actions"><MoreHorizontal size={19} aria-hidden="true" /></summary><div className="absolute right-0 top-full z-30 mt-1.5 grid w-48 gap-0.5 rounded-xl border border-line bg-surface p-1.5 shadow-xl" role="group" aria-label={`Actions for ${workout.title}`}>
        {canComplete && menuItem("Mark complete", <Check size={15} aria-hidden="true" />, complete, "text-accent hover:text-accent")}
        {menuItem("Schedule again", <CalendarPlus size={15} aria-hidden="true" />, reuse)}
        {menuItem("Save as routine", <Bookmark size={15} aria-hidden="true" />, save)}
        <div onClick={event => { if ((event.target as HTMLElement).closest("button")) event.currentTarget.closest("details")?.removeAttribute("open"); }}><ShareActivity buttonClassName="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40 [&>svg]:shrink-0" activity={workout} disabled={busy} text={shareText} /></div>
        {menuItem("Edit session", <Pencil size={15} aria-hidden="true" />, edit)}
        {menuItem("Delete session", <Trash2 size={15} aria-hidden="true" />, remove, "mt-1 border-t border-line pt-1 text-red-400 hover:text-red-400")}
      </div></details>
    </div>
    <dl className={`grid items-stretch divide-x divide-line overflow-hidden rounded-xl border border-line bg-soft/35 text-center tabular-nums ${gym ? "grid-cols-3" : "grid-cols-2"}`}>
      {stats.map(stat => <div className="grid min-w-0 content-center justify-items-center gap-1 px-1.5 py-2.5" key={stat.label}><dt className="text-[10px] font-medium text-muted">{stat.label}</dt><dd className="whitespace-nowrap text-[20px] font-semibold leading-6 tracking-tight">{stat.value}{stat.unit && <small className="ml-1 text-[10px] font-normal text-muted">{stat.unit}</small>}</dd></div>)}
    </dl>
    {exercises.length > 0 && <details className="group w-full min-w-0 self-start md:pl-13"><summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg text-[11px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden before:grid before:size-6 before:shrink-0 before:place-items-center before:border before:border-line before:text-sm before:leading-none before:transition-colors before:content-['+'] group-open:before:content-['−'] group-open:before:border-accent group-open:before:bg-accent-soft group-open:before:text-accent">Exercise details <span className="text-subtle">· {exercises.length}</span></summary><ol className="my-2 grid min-w-0 gap-3 border-t border-line pt-2.5 pl-0 [list-style:none]">{exercises.map(item => <li className="grid min-w-0 grid-cols-1 gap-1 text-xs leading-relaxed" key={item.id}><span className="min-w-0 break-words font-medium">{item.exerciseName}</span><small className="block min-w-0 max-w-full whitespace-normal break-words text-left text-[10px] leading-relaxed text-muted">{exerciseSets(item)}</small></li>)}</ol></details>}
  </article></>;
};
