import { useLanguage } from "../../lib/language";
import { formatTrainingCount } from "../../lib/format-count";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { Dialog } from "../../components/ui/dialog";
import { Button } from "../../components/ui/button";
import { activityLabel } from "../../lib/activity-types";
import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { prettyDate } from "../../lib/api";
import type { TrainingEntry } from "./TrainingTracker";
import { Check } from "lucide-react";
import { ShareActivity } from "../sharing/ShareActivity";
import { ExerciseRow } from "../exercises/ExerciseRow";
import { FeedRunMap } from "./FeedRunMap";
import { isGpsActivity } from "../../lib/routes";
import { gpsVariant } from "../../lib/activity-types";
import { metrics } from "./activity-summary";

const durationLabel = (seconds?: number) => {
  if (seconds == null || seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
    : `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
};


export const ActivityDetailsPage = ({
  entry,
  onClose,
  onEdit,
  onHome,
  shareText,
}: {
  entry: TrainingEntry;
  onClose: () => void;
  onEdit: () => void;
  onHome: () => void;
  shareText: string;
}) => {
  const { t, locale } = useLanguage();
  const type = entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM");
  const exercises = entry.exercises ?? [];
  const isWorkout = type === "GYM";
  const stats = isWorkout
    ? [
        { label: "Exercises", value: String(exercises.length) },
        { label: "Sets", value: String(exercises.reduce((sum, item) => sum + item.sets, 0)) },
        { label: "Duration", value: durationLabel(entry.durationSeconds) },
      ]
    : metrics(entry).map(metric => ({ label: metric.label, value: metric.unit ? `${metric.value} ${metric.unit}` : metric.value }));
  const gpsStats = [
    ...(entry.maxSpeedKmh != null ? [{ label: "Max speed", value: `${entry.maxSpeedKmh.toFixed(1)} km/h` }] : []),
    ...(entry.elevationM != null && type !== "SWIMMING" ? [{ label: "Elevation gain", value: `${Math.round(entry.elevationM)} m` }] : []),
    ...(entry.estimatedCalories != null ? [{ label: "Est. calories", value: `${entry.estimatedCalories} kcal` }] : []),
  ];
  const time = new Intl.DateTimeFormat(typeof document === "undefined" ? "en" : document.documentElement.lang || "en", { hour: "numeric", minute: "2-digit" }).format(new Date(entry.date));

  return (
    <Dialog
      page
      open
      onOpenChange={(open) => { if (!open) onClose(); }}
      title={entry.title}
      titleClassName="text-lg sm:text-xl"
      className="!flex !flex-col !overflow-hidden !pb-0"
      contentClassName="!mt-4 !flex !min-h-0 !flex-1 !flex-col !overflow-hidden"
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="inline-flex min-h-8 items-center gap-2 rounded-lg bg-soft px-2.5">
            <ActivityTypeIcon type={type} size={15} />{t(isGpsActivity(type) && entry.activityVariant ? gpsVariant(type, entry.activityVariant).label : activityLabel(type))}
          </span>
          <span>{prettyDate(entry.date)} · {time}</span>
          <span className="ml-auto rounded-full border border-line px-2.5 py-1 text-[10px] text-subtle">{t('Completed')}</span>
        </div>

        {isWorkout && <div className="flex items-center gap-3 bg-action px-4 py-5 text-on-bright" role="status">
          <span className="grid size-10 shrink-0 place-items-center bg-white text-action"><Check size={20} strokeWidth={2.5} aria-hidden="true" /></span>
          <div><p className="text-base font-bold">{t("Workout saved")}</p><p className="mt-1 text-xs">{t("Your session is complete")}</p></div>
        </div>}

        <section aria-label={t("Session summary")} className={`grid gap-2 ${stats.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0 bg-activity-card px-3 py-3.5">
              <p className="text-[11px] text-muted">{t(stat.label)}</p>
              <p className="mt-1.5 wrap-anywhere text-lg font-bold leading-tight tabular-nums">{stat.value}</p>
            </div>
          ))}
        </section>

        {isGpsActivity(type) && entry.hasRoute && <FeedRunMap id={entry.id} activity={type} />}
        {gpsStats.length > 0 && <dl className="grid grid-cols-3 gap-2">
          {gpsStats.map(stat => <div key={stat.label} className="min-w-0 bg-activity-card p-3">
            <dt className="text-[11px] text-muted">{t(stat.label)}</dt>
            <dd className="mt-1 font-semibold tabular-nums">{stat.value}</dd>
          </div>)}
        </dl>}

        {entry.comments?.trim() && (
          <section className="bg-activity-card p-3.5">
            <h2 className="text-xs font-semibold">{t('Workout note')}</h2>
            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-muted">{entry.comments}</p>
          </section>
        )}

        {isWorkout && (
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">{t('Exercises')}</h2>
                <p className="mt-1 text-[11px] text-muted">{formatTrainingCount(locale, exercises.length, "exercise")} · {formatTrainingCount(locale, exercises.reduce((sum, item) => sum + item.sets, 0), "set")}</p>
              </div>
            </div>
            {exercises.length ? (
              <ol className="m-0 grid list-none gap-2.5 p-0">
                {exercises.map((exercise, index) => (
                  <li key={`${exercise.exerciseName}-${index}`} className="min-w-0 bg-activity-card px-3.5 py-4">
                    <ExerciseRow name={exercise.exerciseName} sets={exercise.sets} />

                    {exercise.setEntries?.length ? (
                      <div className="mt-4">
                        <div className="grid grid-cols-[minmax(40px,.6fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-3 py-1 text-[11px] text-muted">
                          <span>{t('Set')}</span><span>{exercise.measurementType === "TIME" ? "Time" : "Reps"}</span><span>{t('Weight')}</span>
                        </div>
                        <ol className="m-0 list-none p-0">
                          {exercise.setEntries.map((set, setIndex) => (
                            <li key={setIndex} className="mt-1 grid min-h-9 grid-cols-[minmax(40px,.6fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 bg-exercise-row px-3 py-2 text-xs tabular-nums">
                              <span className="font-semibold text-accent">{setIndex + 1}</span>
                              <span>{set.reps}{exercise.measurementType === "TIME" ? " sec" : ""}</span>
                              <span className="wrap-anywhere text-muted">{set.isBodyweight || Number(set.weight) > 0 ? exerciseWeightLabel(set) : "—"}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 bg-exercise-row px-3 py-2.5 text-xs">
                        <span>{exercise.sets} sets × {exercise.reps}{exercise.measurementType === "TIME" ? " sec" : " reps"}</span>
                        {exercise.measurementType !== "TIME" && <span className="text-muted">{exerciseWeightLabel(exercise)}</span>}
                      </div>
                    )}

                    {(exercise.restSeconds != null || exercise.notes?.trim()) && (
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted">
                        {exercise.restSeconds != null && <span>Rest {exercise.restSeconds}s</span>}
                        {exercise.notes?.trim() && <span>{exercise.notes}</span>}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <div className="bg-activity-card px-4 py-8 text-center">
                <p className="text-sm font-medium">{t('No exercises logged')}</p>
                <p className="mt-1.5 text-xs text-muted">{t('This session was saved without exercise details.')}</p>
              </div>
            )}
          </section>
        )}
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-2.5 bg-canvas pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button type="button" variant="outline" className="col-span-full min-h-12 w-full justify-center" onClick={onEdit}>
          {isWorkout ? t("Edit workout") : t("Edit activity")}
        </Button>
        <ShareActivity activity={entry} text={shareText} showIcon={false} buttonClassName="inline-flex min-h-12 w-full items-center justify-center bg-surface px-3 text-sm font-semibold text-ink hover:bg-soft" />
        <Button type="button" className="min-h-12 w-full justify-center" onClick={onHome}>{t("Go to Home")}</Button>
      </div>
    </Dialog>
  );
};
