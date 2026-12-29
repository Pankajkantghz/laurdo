import { useLanguage } from "../../lib/language";
import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { notify } from "../../lib/notifications";
import { LogEditor, type SavedWorkoutLog } from "../activity/LogEditor";
import { ActivityDetailsPage } from "./ActivityDetailsPage";
import { Feedback } from "../../components/common/Feedback";
import { useState } from "react";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { activityLabel } from "../../lib/activity-types";
import { ShareActivity } from "../sharing/ShareActivity";
import { Avatar } from "../auth/Avatar";
import { useApi } from "../../lib/api-context";
import { usePagination } from "../../lib/use-pagination";
import { Pagination } from "../../components/common/Pagination";
import { ChevronDown, ClipboardList, Pencil, Trash2, MoreHorizontal, ArrowUpRight, MessageCircle } from "lucide-react";
import {
  Card,
  CardContent,
} from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { prettyDate } from "../../lib/api";
import type { TrainingEntry } from "./TrainingTracker";
import { HomeSectionHeader } from "./HomeSectionHeader";
import { FeedRunMap } from "./FeedRunMap";
import { FeedWorkoutExercises } from "./FeedWorkoutExercises";
import { useLocation } from "react-router-dom";

const sport = (entry: TrainingEntry) =>
  entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM");
const duration = (seconds?: number) => {
  if (!seconds || seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
    : `${minutes}m ${Math.floor(seconds % 60)}s`;
};
const metrics = (entry: TrainingEntry) => {
  const type = sport(entry);
  if (type === "GYM")
    return [
      { label: "Exercises", value: String(entry.exerciseCount ?? 0), unit: "" },
      { label: "Sets", value: String(entry.sets), unit: "" },
      { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
    ];
  const seconds =
    entry.distanceKm > 0 && entry.durationSeconds
      ? Math.round(entry.durationSeconds / entry.distanceKm)
      : null;
  return [
    ...(type === "YOGA"
      ? []
      : [
          {
            label: "Distance",
            value: entry.distanceKm > 0 ? entry.distanceKm.toFixed(2) : "—",
            unit: entry.distanceKm > 0 ? "km" : "",
          },
        ]),
    ...(type === "RUN"
      ? [
          {
            label: "Average pace",
            value:
              seconds == null
                ? "—"
                : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
            unit: seconds == null ? "" : "/km",
          },
        ]
      : []),
    { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
  ];
};
const timeLabel = (date: string) =>
  `${prettyDate(date)} · ${new Intl.DateTimeFormat(typeof document === "undefined" ? "en" : document.documentElement.lang || "en", { hour: "numeric", minute: "2-digit" }).format(new Date(date))}`;
type FeedExercise = NonNullable<TrainingEntry["exercises"]>[number];
const entryFromSavedWorkout = (workout: SavedWorkoutLog, previous: TrainingEntry): TrainingEntry => {
  const exercises = workout.workoutExercises.map((item) => ({
    exerciseName: item.exerciseName ?? item.exercise?.name ?? "Exercise",
    sets: item.sets,
    reps: item.reps,
    measurementType: item.measurementType,
    weight: item.weight == null ? null : Number(item.weight),
    isBodyweight: item.isBodyweight,
    restSeconds: item.restSeconds,
    notes: item.notes,
    setEntries: item.setEntries?.map((set) => ({
      ...set,
      weight: set.weight == null ? null : Number(set.weight),
    })) ?? null,
  }));
  return {
    ...previous,
    recordKind: "workout",
    id: workout.id,
    activityType: workout.activityType,
    kind: workout.activityType === "RUN" ? "run" : "workout",
    date: workout.scheduledAt,
    title: workout.title,
    distanceKm: Number(workout.distanceKm ?? 0),
    durationSeconds: workout.durationSeconds ?? undefined,
    comments: workout.comments,
    exerciseCount: exercises.length,
    exercises,
    sets: exercises.reduce((sum, item) => sum + item.sets, 0),
  };
};
const variableSetEntries = (exercise: FeedExercise) => {
  const entries = exercise.setEntries ?? [];
  const signatures = new Set(entries.map((set) => `${set.reps}:${exerciseWeightLabel(set)}`));
  return entries.length > 1 && signatures.size > 1 ? entries : null;
};
const exerciseSetSummary = (exercise: FeedExercise) => {
  const entries = variableSetEntries(exercise);
  const unit = exercise.measurementType === "TIME" ? "sec" : "reps";
  if (entries) {
    return entries.map((set, index) => `${index + 1}: ${set.reps} ${unit} × ${exerciseWeightLabel(set)}`).join(" · ");
  }
  return `${exercise.reps} ${unit} · ${exerciseWeightLabel(exercise)}`;
};
const exerciseCompactSummary = (exercise: FeedExercise) => {
  const entries = variableSetEntries(exercise);
  if (!entries) return exerciseSetSummary(exercise);
  const reps = entries.map((set) => set.reps);
  const unit = exercise.measurementType === "TIME" ? "sec" : "reps";
  const repsSummary = Math.min(...reps) === Math.max(...reps)
    ? `${reps[0]} ${unit}`
    : `${Math.min(...reps)}–${Math.max(...reps)} ${unit}`;
  const weights = new Set(entries.map(entry => exerciseWeightLabel(entry)));
  return `${repsSummary} · ${weights.size > 1 ? "weights vary" : [...weights][0]}`;
};

export const ActivityFeed = ({
  entries,
  onViewAll,
  onLogActivity,
  reload,
}: {
  entries: TrainingEntry[];
  onViewAll: () => void;
  onLogActivity: () => void;
  reload: () => Promise<void>;
}) => {
  const { api, user } = useApi();
  const { state } = useLocation();
  const { t } = useLanguage();
  const [editing, setEditing] = useState<TrainingEntry | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const remove = async (entry: TrainingEntry) => {
    if (
      removing ||
      !window.confirm(`Delete “${entry.title}”? This cannot be undone.`)
    )
      return;
    setRemoving(entry.id);
    setActionError(null);
    try {
      await api.request(
        `/${(entry.recordKind ?? entry.kind) === "workout" ? "workouts" : "runs"}/${entry.id}`,
        { method: "DELETE" },
      );
      setSelected(null);
      notify.success("Activity deleted.");
      await reload();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete activity.",
      );
    } finally {
      setRemoving(null);
    }
  };
  const [selected, setSelected] = useState<TrainingEntry | null>(null);
  const endToday = new Date();
  endToday.setHours(23, 59, 59, 999);
  const activities = entries
    .filter((entry) => new Date(entry.date) <= endToday)
    .sort((a, b) => b.date.localeCompare(a.date));
  const pagination = usePagination(activities, 7, "", reload);
  const shareText = (entry: TrainingEntry) =>
    [
      `${user?.name ?? "My"} · ${entry.title}`,
      `${activityLabel(sport(entry))} · ${timeLabel(entry.date)}`,
      ...metrics(entry).map((stat) =>
        `${stat.label}: ${stat.value} ${stat.unit}`.trim(),
      ),
      ...(entry.exercises ?? []).map(
        (item) =>
          `${item.exerciseName}: ${exerciseSetSummary(item)}`,
      ),
      "Logged with Laurdo",
    ].join("\n");
  const statList = (entry: TrainingEntry, centered = false) => (
    <dl className={`feed-metrics grid grid-cols-3 items-start gap-3 ${centered ? "rounded-xl bg-soft/50 px-3 py-3 max-md:rounded-none max-md:bg-transparent max-md:p-0" : "my-5"}`}>
      {metrics(entry).map((stat) => (
        <div key={stat.label} className={`min-w-0 ${centered ? "grid content-center justify-items-center gap-1.5 text-center max-md:justify-items-start max-md:gap-0.5 max-md:text-left" : "pl-3 first:pl-0"}`}>
          <dt className="text-[10px] text-muted">{t(stat.label as "Exercises" | "Sets" | "Duration" | "Distance" | "Average pace")}</dt>
          <dd className={`${centered ? "mt-0 leading-8.5" : "mt-1.5"} text-[clamp(16px,2vw,24px)] font-semibold tabular-nums tracking-tight`}>
            {stat.value}
            {stat.unit && <small className="ml-1 text-[10px] text-muted">{stat.unit}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
  return (
    <>
      <Card className={`w-full min-w-0 border-0 bg-transparent shadow-none ${state?.savedRun ? "max-md:order-first" : "max-md:order-6"}`}>
        <div className="home-feed-heading"><HomeSectionHeader title={t("Recent activity")} onViewAll={onViewAll} /></div>
        <CardContent className="p-0 max-md:!p-0">
          <Feedback error={actionError} />
          {activities.length ? (
            <div
              className="flex flex-col gap-3.5 max-md:gap-0"
              role="region"
              aria-label="Recent activities"
              tabIndex={0}
            >
              {pagination.items.map((entry) => (
                <article className="feed-entry flex min-w-0 flex-col gap-4 overflow-hidden rounded-xl border border-line bg-surface p-4 md:p-5 max-md:gap-3 max-md:rounded-none max-md:border-x-0 max-md:border-b max-md:border-t-0 max-md:bg-transparent max-md:px-1 max-md:py-5" key={`${entry.kind}-${entry.id}`}>
                  <div className="mb-1 flex min-w-0 items-center gap-2.5">
                    <span className="feed-avatar size-9 shrink-0"><Avatar id={user?.avatarId} /></span>
                    <div className="min-w-0 flex-1">
                      <strong className="block text-xs font-medium">{user?.name ?? "Your activity"}</strong>
                      <time className="mt-1 block text-[10px] leading-normal text-muted" dateTime={entry.date}>{timeLabel(entry.date)}</time>
                    </div>
                    <details className="group relative shrink-0"
                      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open"); }}
                      onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}>
                      <summary className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-lg text-muted hover:bg-soft hover:text-ink group-open:bg-soft group-open:text-ink [&::-webkit-details-marker]:hidden" title="Activity options" aria-label={`Options for ${entry.title}`}>
                        <MoreHorizontal size={20} aria-hidden="true" />
                      </summary>
                      <div className="absolute right-0 top-full z-20 mt-1 min-w-42.5 rounded-lg border border-line bg-surface p-1 shadow-lg">
                        <button className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40" type="button" disabled={Boolean(removing)} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); setActionError(null); setEditing(entry); }}>
                          <Pencil size={16} aria-hidden="true" />Edit activity
                        </button>
                        <button className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-xs text-red-400 hover:bg-soft disabled:cursor-not-allowed disabled:opacity-40" type="button" disabled={Boolean(removing)} onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void remove(entry); }}>
                          <Trash2 size={16} aria-hidden="true" />Delete activity
                        </button>
                      </div>
                    </details>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center self-center text-moss max-md:hidden [&>svg]:block"><ActivityTypeIcon type={sport(entry)} size={20} /></span>
                    <div><h3 className="mt-0.5 text-lg font-semibold leading-snug tracking-tight"><button className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss" type="button" onClick={() => setSelected(entry)}>{entry.title}</button></h3></div>
                  </div>
                  <div className={sport(entry) === "GYM" && Boolean(entry.exercises?.length) ? "max-md:hidden" : ""}>{statList(entry, true)}</div>
                  {sport(entry) === "RUN" && entry.hasRoute && <div className="feed-map"><FeedRunMap id={entry.id} /></div>}
                  {sport(entry) === "GYM" && Boolean(entry.exercises?.length) && <FeedWorkoutExercises entry={entry} />}
                  {sport(entry) === "GYM" && Boolean(entry.exercises?.length) && (
                    <details className="group/exercises min-w-0 max-md:hidden">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-muted hover:text-ink [&::-webkit-details-marker]:hidden">{t("Exercise details")}<ChevronDown size={15} className="transition-transform group-open/exercises:rotate-180" aria-hidden="true" /></summary>
                      <ol className="m-0 flex list-none flex-col p-0">
                        {entry.exercises?.map((exercise, index) => {
                          const setEntries = variableSetEntries(exercise);
                          return <li className="flex items-start gap-3 py-2.5 first:pt-1.5 last:pb-1" key={index}>
                            <span className="flex min-w-8.5 shrink-0 flex-col items-center justify-center text-base font-medium tabular-nums leading-tight">{exercise.sets}<small className="mt-0.5 text-[9px] font-normal text-muted">{t("sets")}</small></span>
                            <div className="min-w-0 flex-1">
                              <strong className="block wrap-break-word text-xs font-medium leading-normal">{exercise.exerciseName}</strong>
                              {setEntries ? <details className="group mt-0.5">
                                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 text-[10px] leading-snug text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-moss [&::-webkit-details-marker]:hidden">
                                  <span>{exerciseCompactSummary(exercise)}</span><span className="inline-flex shrink-0 items-center gap-1 font-medium text-accent">{t("Set details")}<ChevronDown size={13} className="transition-transform group-open:rotate-180" aria-hidden="true" /></span>
                                </summary>
                                <ul className="mt-1 flex list-none flex-wrap gap-1 p-0" aria-label={`Set details for ${exercise.exerciseName}`}>
                                  {setEntries.map((set, setIndex) => <li key={setIndex} className="inline-flex min-h-7 items-center gap-1 rounded-md border border-line bg-soft px-2 py-1 text-[10px] leading-tight tabular-nums"><span className="text-subtle">S{setIndex + 1}</span><span>{set.reps}{exercise.measurementType === "TIME" ? "s" : ""}</span><span className="text-muted">×</span><span className="text-muted">{exerciseWeightLabel(set)}</span></li>)}
                                </ul>
                              </details> : <span className="mt-0.5 block text-[11px] leading-normal text-muted">{exerciseSetSummary(exercise)}</span>}
                            </div>
                          </li>;
                        })}
                      </ol>
                    </details>
                  )}
                  <footer className="flex justify-end border-0 pt-0 max-md:border-t max-md:border-line max-md:pt-2">
                    <div className="grid w-full grid-cols-3 gap-2 md:hidden">
                      <button type="button" onClick={() => setSelected(entry)} aria-label={`View details for ${entry.title}`}
                        className="flex min-h-11 items-center justify-center gap-1.5 text-xs text-muted hover:text-ink"><MessageCircle size={18} />Details</button>
                      <ShareActivity disabled={Boolean(removing)} showIcon buttonClassName="flex min-h-11 w-full items-center justify-center gap-1.5 text-xs text-muted hover:text-ink disabled:opacity-50" activity={entry} text={shareText(entry)} />
                      <button type="button" onClick={() => setEditing(entry)} aria-label={`Edit ${entry.title}`}
                        className="flex min-h-11 items-center justify-center gap-1.5 text-xs text-muted hover:text-ink"><Pencil size={17} />Edit</button>
                    </div>
                    <div className="hidden w-full items-center justify-end gap-2 md:flex">
                      <div className="ml-auto flex items-center gap-2">
                        <ShareActivity disabled={Boolean(removing)} showIcon buttonClassName="inline-flex h-11 w-31 items-center justify-center rounded-lg border border-line text-xs font-medium text-muted hover:bg-soft hover:text-ink disabled:opacity-50" activity={entry} text={shareText(entry)} />
                        <button className="inline-flex h-11 w-31 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink hover:bg-soft max-md:w-full" type="button" onClick={() => setSelected(entry)} aria-label={`View details for ${entry.title}`}>{t("View details")}<ArrowUpRight size={15} aria-hidden="true" /></button>
                      </div>
                    </div>
                  </footer>
                </article>
              ))}
              <Pagination {...pagination} label="activities" />
            </div>
          ) : (
            <div className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-line bg-surface px-5 py-9 text-center lg:min-h-[max(360px,calc(100dvh-300px))]">
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-soft text-muted">
                <ClipboardList size={25} />
              </span>
              <h3 className="text-sm font-semibold">{t("No activities yet")}</h3>
              <p className="mt-2.5 max-w-70 text-xs leading-relaxed text-muted">{t("Your completed sessions will appear here.")}</p>
              <Button className="mt-5" onClick={onLogActivity}>{t("Log an activity")}</Button>
            </div>
          )}
        </CardContent>
      </Card>
      {selected && (
        <ActivityDetailsPage
          entry={selected}
          onClose={() => setSelected(null)}
          onEdit={() => {
            const entry = selected;
            setSelected(null);
            setActionError(null);
            setEditing(entry);
          }}
        />
      )}
      {editing && (
        <LogEditor
          entry={{ id: editing.id, kind: editing.recordKind ?? editing.kind }}
          onClose={() => setEditing(null)}
          onSaved={(workout) => {
            const previous = editing;
            setEditing(null);
            if (workout) setSelected(entryFromSavedWorkout(workout, previous));
            void reload().catch((error) =>
              setActionError(
                error instanceof Error
                  ? error.message
                  : "Could not refresh activities.",
              ),
            );
          }}
        />
      )}
    </>
  );
};
