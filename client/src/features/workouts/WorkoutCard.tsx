import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { localDateKey } from "../../lib/dates";
import { ShareActivity } from "../../components/common/ShareActivity";
import { Bookmark, CalendarPlus, Check, Pencil, Trash2 } from "lucide-react";
import { prettyDate, todayKey } from "../../lib/api";
import { activityLabel } from "../../lib/activity-types";
import type { Workout } from "./WorkoutsPage";

export const WorkoutCard = ({ workout, busy, view, edit, reuse, save, complete, remove }: { workout: Workout; busy: boolean; view: () => void; edit: () => void; reuse: () => void; save: () => void; complete: () => void; remove: () => void }) => {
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
  const shareText = [workout.title, `${activityLabel(workout.activityType)} · ${prettyDate(workout.scheduledAt)}`, ...(workout.distanceKm == null ? [] : [`Distance: ${workout.distanceKm} km`]), ...(workout.durationSeconds == null ? [] : [`Duration: ${Math.floor(workout.durationSeconds / 60)}m ${workout.durationSeconds % 60}s`]), ...exercises.map((item, index) => `${index + 1}. ${item.exerciseName} — ${item.sets} sets × ${item.reps} reps · ${exerciseWeightLabel(item)}${item.restSeconds ? ` · Rest ${item.restSeconds}s` : ""}`), "Logged with Laurdo"].join("\n");
  return <article className={`workout-session-row ${gym ? "session-gym" : "session-endurance"}`}>
    <div className="session-row-identity"><span className="session-row-kind-icon"><ActivityTypeIcon type={workout.activityType ?? "GYM"} size={20} /></span><div className="session-row-title-block"><h2><button type="button" onClick={view}>{workout.title}</button></h2><p>{prettyDate(workout.scheduledAt)}<span aria-hidden="true">·</span>{new Date(workout.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p></div></div>
    <dl className="session-row-stats">{stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}{stat.unit && <small>{stat.unit}</small>}</dd></div>)}</dl>
    {exercises.length > 0 && <details className="session-row-exercises"><summary>Exercise details</summary><ol>{exercises.map(item => <li key={item.id}><span>{item.exerciseName}</span><small>{item.sets} × {item.reps} · {exerciseWeightLabel(item)}</small></li>)}</ol></details>}
    <div className="session-row-actions session-icon-actions" role="group" aria-label={`Actions for ${workout.title}`}>
      {canComplete && <button type="button" className="session-complete" title="Mark complete" aria-label={`Mark ${workout.title} complete`} disabled={busy} onClick={complete}><Check size={17} /></button>}
      <button type="button" title="Schedule again" aria-label={`Schedule ${workout.title} again`} disabled={busy} onClick={reuse}><CalendarPlus size={17} /></button>
      <button type="button" title="Save as routine" aria-label={`Save ${workout.title} as a routine`} disabled={busy || (gym && !exercises.length)} onClick={save}><Bookmark size={17} /></button>
      <ShareActivity iconOnly title={workout.title} disabled={busy} text={shareText} />
      <button type="button" title="Edit session" aria-label={`Edit ${workout.title}`} disabled={busy} onClick={edit}><Pencil size={17} /></button>
      <button type="button" className="session-delete" title="Delete session" aria-label={`Delete ${workout.title}`} disabled={busy} onClick={remove}><Trash2 size={17} /></button>
    </div>
  </article>;
};
