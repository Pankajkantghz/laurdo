import { ClipboardList, MoreHorizontal, SquarePen, Trash2, Bookmark, CalendarPlus } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "../../lib/language";
import { prettyDate } from "../../lib/api";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { ShareActivity } from "../sharing/ShareActivity";
import { ExerciseRow } from "../exercises/ExerciseRow";
import { useOpenExercise } from "./ExerciseRoute";
import type { ExerciseOption } from "./WorkoutForm";
import type { Workout } from "./WorkoutsPage";
import { FeedRunMap } from "../dashboard/FeedRunMap";
import { isGpsActivity } from "../../lib/routes";
import { gpsVariant } from "../../lib/activity-types";
import { paceText } from "../run-tracker/gps-utils";

export function TrainingSessionCard({ workout, busy, view, edit, reuse, save, remove, shareText, exercisesCatalog }: {
  workout: Workout; busy: boolean; view: () => void; edit: () => void; reuse: () => void;
  save: () => void; remove: () => void; shareText: string; exercisesCatalog: ExerciseOption[];
}) {
  const { t, locale } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const openExercise = useOpenExercise();
  const exercises = workout.workoutExercises;
  const gym = !workout.activityType || workout.activityType === "GYM";
  const volume = exercises.reduce((sum, item) => {
    if (item.measurementType === "TIME" || item.isBodyweight) return sum;
    if (item.setEntries?.length) return sum + item.setEntries.reduce((total, set) => total + (set.isBodyweight ? 0 : set.reps * (Number(set.weight) || 0)), 0);
    return sum + item.sets * item.reps * (Number(item.weight) || 0);
  }, 0);
  const duration = workout.durationSeconds == null ? "—" : `${Math.floor(workout.durationSeconds / 60)}m ${Math.floor(workout.durationSeconds % 60)}s`;
  const gpsActivity = isGpsActivity(workout.activityType) ? workout.activityType : null;
  const distance = Number(workout.distanceKm ?? 0);
  const swimming = gpsActivity === "SWIMMING";
  const speedBased = gpsActivity === "CYCLING" || gpsActivity === "SKATING";
  const pace = distance > 0 && workout.durationSeconds ? speedBased ? `${(distance * 3600 / workout.durationSeconds).toFixed(1)} km/h`
    : `${paceText(workout.durationSeconds, distance, swimming ? 0.1 : 1)} ${swimming ? "/100 m" : "/km"}` : "—";
  const variant = gpsActivity && workout.activityVariant ? gpsVariant(gpsActivity, workout.activityVariant).label : null;
  const actionClass = "grid min-h-11 w-full place-items-center text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent";
  const menuAction = (label: string, icon: React.ReactNode, action: () => void) => <button type="button" disabled={busy} className="flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium text-ink hover:bg-soft focus-visible:bg-soft disabled:opacity-50" onClick={event => { event.currentTarget.closest("details")?.removeAttribute("open"); action(); }}><span className="shrink-0 text-accent">{icon}</span><span>{label}</span></button>;
  return <article className="grid min-w-0 gap-3 bg-activity-card p-3 md:hidden">
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid size-10 shrink-0 place-items-center bg-accent-soft text-accent"><ActivityTypeIcon type={workout.activityType ?? "GYM"} size={20} /></span>
      <div className="min-w-0 flex-1"><button type="button" onClick={view} className="text-left text-sm font-bold leading-tight wrap-anywhere">{workout.title}</button>
        <p className="mt-0.5 text-xs text-muted">{variant && `${t(variant)} · `}{prettyDate(workout.scheduledAt)} · {new Date(workout.scheduledAt).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })}</p></div>
      <details className="relative shrink-0" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }}
        onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}>
        <summary className="grid size-10 cursor-pointer list-none place-items-center text-accent [&::-webkit-details-marker]:hidden" aria-label={`More actions for ${workout.title}`}><MoreHorizontal size={22} /></summary>
        <div className="absolute top-full right-0 z-40 mt-1.5 grid w-56 gap-0.5 border border-line bg-surface p-1.5 shadow-xl">
          {menuAction(t("Save as routine"), <Bookmark size={16} />, save)}
          {menuAction(t("Schedule again"), <CalendarPlus size={16} />, reuse)}
          {menuAction(t("Delete"), <Trash2 size={16} />, remove)}
        </div>
      </details>
    </div>
    {gpsActivity ? <>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        {[
          { label: "Distance", value: distance > 0 ? swimming ? `${Math.round(distance * 1000)} m` : `${distance.toFixed(2)} km` : "—" },
          { label: speedBased ? "Average speed" : "Average pace", value: pace },
          { label: "Duration", value: duration },
        ].map(stat => <div key={stat.label} className="min-w-0"><dt className="text-muted">{t(stat.label)}</dt><dd className="mt-0.5 wrap-anywhere text-base font-bold leading-tight tabular-nums">{stat.value}</dd></div>)}
      </dl>
      {workout.hasRoute && <FeedRunMap id={workout.id} activity={gpsActivity} />}
    </> : <dl className="grid grid-cols-2 gap-2 text-xs"><div><dt className="text-muted">{t("Time")}</dt><dd className="mt-0.5 text-base font-bold leading-tight tabular-nums">{duration}</dd></div>
      <div><dt className="text-muted">{t(gym ? "Logged volume" : "Distance")}</dt><dd className="mt-0.5 text-base font-bold leading-tight tabular-nums">{gym ? volume > 0 ? `${Math.round(volume).toLocaleString(locale)} kg` : "—" : workout.distanceKm == null ? "—" : `${Number(workout.distanceKm).toFixed(2)} km`}</dd></div></dl>
    }
    {gym && exercises.length > 0 && <><ul className="grid gap-1">
      {(expanded ? exercises : exercises.slice(0, 4)).map(item => {
        const exercise = exercisesCatalog.find(candidate => candidate.id === item.exerciseId);
        return <li key={item.id}>
          <ExerciseRow name={item.exerciseName} canonicalName={exercise?.canonicalName} sets={item.sets}
            onOpen={() => openExercise(exercise ?? { id: item.exerciseId ?? item.id, name: item.exerciseName })} />
        </li>;
      })}
    </ul>{exercises.length > 4 && <button type="button" className="min-h-10 text-xs text-muted" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? t("Show fewer exercises") : `See ${exercises.length - 4} more exercises`}</button>}</>}
    <footer className="grid grid-cols-3 gap-2"><button type="button" className={actionClass} onClick={view} aria-label={`View details for ${workout.title}`}><ClipboardList size={21} /></button>
      <ShareActivity activity={workout} text={shareText} iconOnly buttonClassName={actionClass} />
      <button type="button" className={actionClass} disabled={busy} onClick={edit} aria-label={`Edit ${workout.title}`}><SquarePen size={21} /></button></footer>
  </article>;
}
