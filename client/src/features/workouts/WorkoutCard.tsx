import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { localDateKey } from "../../lib/dates";
import { ShareActivity } from "../sharing/ShareActivity";
import { Bookmark, CalendarPlus, Check, MoreHorizontal, MoreVertical, Pencil, Play, Trash2 } from "lucide-react";
import { prettyDate, todayKey } from "../../lib/api";
import { activityLabel } from "../../lib/activity-types";
import type { Workout } from "./WorkoutsPage";
import { TrainingSessionCard } from "./TrainingSessionCard";
import { ExerciseGif } from "../exercises/ExerciseGif";
import { useOpenExercise } from "./ExerciseRoute";
import type { ExerciseOption } from "./WorkoutForm";
import { useState } from "react";

export const WorkoutCard = ({ workout, busy, view, edit, reuse, save, complete, remove, start, exercisesCatalog = [], compact = false, missed = false }: { workout: Workout; busy: boolean; view: () => void; edit: () => void; reuse: () => void; save: () => void; complete: () => void; remove: () => void; start: () => void; exercisesCatalog?: ExerciseOption[]; compact?: boolean; missed?: boolean }) => {
  const [showAllExercises, setShowAllExercises] = useState(false);
  const openExercise = useOpenExercise();
  const canComplete = workout.status === "PENDING" && new Date(workout.scheduledAt).getTime() <= Date.now();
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
    const scheduledLabel = missed || relativeDate === "Today" || relativeDate === "Tomorrow"
      ? relativeDate
      : new Intl.DateTimeFormat([], { month: "short", day: "numeric", year: "numeric" }).format(scheduledDate);
    const scheduledTime = scheduledDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const summary = gym
      ? `${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"}`
      : workout.distanceKm != null ? `${Number(workout.distanceKm).toFixed(2)} km` : activityLabel(workout.activityType);
    const compactAction = (label: string, icon: React.ReactNode, action: () => void) => <button type="button" disabled={busy} className="flex min-h-10 w-full items-center gap-2 px-3 text-left text-xs hover:bg-soft" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); action(); }}>{icon}{label}</button>;
    return <article className="grid min-w-0 gap-3 rounded-lg border border-line bg-surface p-3.5 text-ink">
      <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={workout.activityType ?? "GYM"} size={18} /></span>
      <button type="button" onClick={view} aria-label={`View scheduled workout ${workout.title}`} className="flex min-w-0 flex-1 flex-col text-left transition-colors hover:text-accent focus-visible:outline-2 focus-visible:outline-accent">
        <strong className="block w-full truncate text-sm font-semibold">{workout.title}</strong>
        <small className="mt-0.5 block text-xs leading-4 text-muted">{scheduledLabel} · {scheduledTime}</small>
      </button>
      <details className="relative" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }} onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}>
        <summary className="grid size-9 cursor-pointer list-none place-items-center text-muted hover:text-ink [&::-webkit-details-marker]:hidden" aria-label={`More actions for ${workout.title}`}><MoreVertical size={19} /></summary>
        <div className="absolute top-full right-0 z-40 mt-1 w-48 border border-line bg-surface p-1 shadow-xl">
          {compactAction("Edit session", <Pencil size={15} />, edit)}
          {(!gym || (exercises.length > 0 && exercises.every(item => item.exerciseId))) && compactAction("Save as routine", <Bookmark size={15} />, save)}
          {compactAction("Schedule again", <CalendarPlus size={15} />, reuse)}
          {canComplete && compactAction("Mark complete", <Check size={15} />, complete)}
          {compactAction("Delete", <Trash2 size={15} />, remove)}
        </div>
      </details>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-3 border-t border-line pt-2.5 text-xs">
        <span className="font-semibold">{summary}</span>
        <button type="button" aria-expanded={gym ? showAllExercises : undefined} onClick={gym ? () => setShowAllExercises(current => !current) : view} className="shrink-0 font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">{showAllExercises && gym ? "Hide details" : "See details"}</button>
      </div>
      {gym && showAllExercises && <ul className="grid gap-1.5">{exercises.map(item => <li key={item.id}>
        <button type="button" className="flex w-full min-w-0 items-center gap-2 bg-soft px-2 py-1.5 text-left text-xs hover:bg-accent-soft"
          aria-label={`View ${item.exerciseName} animation and details`}
          onClick={() => openExercise(exercisesCatalog.find(exercise => exercise.id === item.exerciseId) ?? { id: item.exerciseId ?? item.id, name: item.exerciseName })}>
          <ExerciseGif name={item.exerciseName} compact still />
          <span className="min-w-0 leading-snug"><strong className="font-semibold">{item.sets} {item.sets === 1 ? "set" : "sets"}</strong> {item.exerciseName}</span>
        </button>
      </li>)}</ul>}
      <button type="button" title={gym ? "Start workout" : "Start session"} aria-label={`Start ${workout.title}`} disabled={busy || (gym && (!exercises.length || exercises.some(item => !item.exerciseId)))} onClick={start} className="flex min-h-11 w-full items-center justify-center gap-2 bg-action px-3 text-sm font-semibold text-on-bright hover:bg-action-hover disabled:bg-soft disabled:text-muted disabled:opacity-40"><Play size={14} fill="currentColor" aria-hidden="true" />{gym ? "Start workout" : "Start session"}</button>
    </article>;
  }
  const menuItem = (label: string, icon: React.ReactNode, action: () => void, className = "") => <button type="button" disabled={busy} onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); action(); }} className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40 ${className}`}>{icon}{label}</button>;
  return <>
    {workout.status === "COMPLETED" && <TrainingSessionCard workout={workout} busy={busy} view={view} edit={edit} reuse={reuse} save={save} remove={remove} shareText={shareText} exercisesCatalog={exercisesCatalog} />}
    <article className={`${workout.status === "COMPLETED" ? "max-md:hidden" : ""} grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(280px,340px)] items-center gap-x-8 gap-y-3.5 rounded-[10px] border border-line bg-surface px-6 pt-5.5 pb-4 max-md:grid-cols-1 max-md:gap-3 max-md:rounded-xl max-md:px-4 max-md:py-3.5`}>
    <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:block"><ActivityTypeIcon type={workout.activityType ?? "GYM"} size={19} /></span><div className="min-w-0 flex-1"><h2 className="wrap-break-word text-[16px] font-semibold leading-tight tracking-[-.02em]"><button className="text-left hover:text-accent" type="button" onClick={view}>{workout.title}</button></h2><p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] leading-4 text-muted">{prettyDate(workout.scheduledAt)}<span aria-hidden="true">·</span>{new Date(workout.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p></div>
      <details className="group relative shrink-0"><summary className="grid size-10 cursor-pointer list-none place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden" aria-label={`More actions for ${workout.title}`} title="More actions"><MoreHorizontal size={19} aria-hidden="true" /></summary><div className="absolute right-0 top-full z-30 mt-1.5 grid w-48 gap-0.5 rounded-xl border border-line bg-surface p-1.5 shadow-xl" role="group" aria-label={`Actions for ${workout.title}`}>
        {menuItem("Edit session", <Pencil size={15} aria-hidden="true" />, edit)}
        {(!gym || (exercises.length > 0 && exercises.every(item => item.exerciseId))) && menuItem("Save as routine", <Bookmark size={15} aria-hidden="true" />, save)}
        {menuItem("Schedule again", <CalendarPlus size={15} aria-hidden="true" />, reuse)}
        {canComplete && menuItem("Mark complete", <Check size={15} aria-hidden="true" />, complete)}
        {workout.status === "COMPLETED" && <div onClick={event => { if ((event.target as HTMLElement).closest("button")) event.currentTarget.closest("details")?.removeAttribute("open"); }}><ShareActivity buttonClassName="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-xs text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40 [&>svg]:shrink-0" activity={workout} disabled={busy} text={shareText} /></div>}
        {menuItem("Delete session", <Trash2 size={15} aria-hidden="true" />, remove, "mt-1 border-t border-line pt-1 text-red-400 hover:text-red-400")}
      </div></details>
    </div>
    <dl className={`grid items-stretch divide-x divide-line overflow-hidden rounded-xl border border-line bg-soft/35 text-center tabular-nums ${gym ? "grid-cols-3" : "grid-cols-2"}`}>
      {stats.map(stat => <div className="grid min-w-0 content-center justify-items-center gap-1 px-1.5 py-2.5" key={stat.label}><dt className="text-[10px] font-medium text-muted">{stat.label}</dt><dd className="whitespace-nowrap text-[20px] font-semibold leading-6 tracking-tight">{stat.value}{stat.unit && <small className="ml-1 text-[10px] font-normal text-muted">{stat.unit}</small>}</dd></div>)}
    </dl>
    {exercises.length > 0 && <details className="group w-full min-w-0 self-start md:pl-13"><summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg text-[11px] font-medium text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden before:grid before:size-6 before:shrink-0 before:place-items-center before:border before:border-line before:text-sm before:leading-none before:transition-colors before:content-['+'] group-open:before:content-['−'] group-open:before:border-accent group-open:before:bg-accent-soft group-open:before:text-accent">Exercise details <span className="text-subtle">· {exercises.length}</span></summary><ol className="my-2 grid min-w-0 gap-3 border-t border-line pt-2.5 pl-0 [list-style:none]">{exercises.map(item => <li className="grid min-w-0 grid-cols-1 gap-1 text-xs leading-relaxed" key={item.id}><span className="min-w-0 break-words font-medium">{item.exerciseName}</span><small className="block min-w-0 max-w-full whitespace-normal break-words text-left text-[10px] leading-relaxed text-muted">{exerciseSets(item)}</small></li>)}</ol></details>}
  </article></>;
};
