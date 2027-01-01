import { activityLabel } from "../../lib/activity-types";
import { prettyDate } from "../../lib/api";
import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { isGpsActivity } from "../../lib/routes";
import { paceText } from "../run-tracker/gps-utils";
import type { TrainingEntry } from "./TrainingTracker";

export const sport = (entry: TrainingEntry) =>
  entry.activityType ?? (entry.kind === "run" ? "RUN" : "GYM");
const duration = (seconds?: number) => {
  if (!seconds || seconds <= 0) return "—";
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
    : `${minutes}m ${Math.floor(seconds % 60)}s`;
};
export const metrics = (entry: TrainingEntry) => {
  const type = sport(entry);
  if (type === "GYM")
    return [
      { label: "Exercises", value: String(entry.exerciseCount ?? 0), unit: "" },
      { label: "Sets", value: String(entry.sets), unit: "" },
      { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
    ];
  const swimming = type === "SWIMMING";
  const speedBased = type === "CYCLING" || type === "SKATING";
  const hasPace = entry.distanceKm > 0 && (entry.durationSeconds ?? 0) > 0;
  return [
    ...(type === "YOGA"
      ? []
      : [
          {
            label: "Distance",
            value: entry.distanceKm > 0 ? swimming ? String(Math.round(entry.distanceKm * 1000)) : entry.distanceKm.toFixed(2) : "—",
            unit: entry.distanceKm > 0 ? swimming ? "m" : "km" : "",
          },
        ]),
    ...(isGpsActivity(type)
      ? [
          {
            label: speedBased ? "Average speed" : "Average pace",
            value: !hasPace ? "—" : speedBased ? (entry.distanceKm * 3600 / entry.durationSeconds!).toFixed(1)
              : paceText(entry.durationSeconds!, entry.distanceKm, swimming ? 0.1 : 1),
            unit: !hasPace ? "" : speedBased ? "km/h" : swimming ? "/100 m" : "/km",
          },
        ]
      : []),
    { label: "Duration", value: duration(entry.durationSeconds), unit: "" },
  ];
};
export const timeLabel = (date: string) =>
  `${prettyDate(date)} · ${new Intl.DateTimeFormat(typeof document === "undefined" ? "en" : document.documentElement.lang || "en", { hour: "numeric", minute: "2-digit" }).format(new Date(date))}`;
type FeedExercise = NonNullable<TrainingEntry["exercises"]>[number];
export const variableSetEntries = (exercise: FeedExercise) => {
  const entries = exercise.setEntries ?? [];
  const signatures = new Set(entries.map((set) => `${set.reps}:${exerciseWeightLabel(set)}`));
  return entries.length > 1 && signatures.size > 1 ? entries : null;
};
export const exerciseSetSummary = (exercise: FeedExercise) => {
  const entries = variableSetEntries(exercise);
  const unit = exercise.measurementType === "TIME" ? "sec" : "reps";
  if (entries) {
    return entries.map((set, index) => `${index + 1}: ${set.reps} ${unit} × ${exerciseWeightLabel(set)}`).join(" · ");
  }
  return `${exercise.reps} ${unit} · ${exerciseWeightLabel(exercise)}`;
};
export const exerciseCompactSummary = (exercise: FeedExercise) => {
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

export const activityShareText = (entry: TrainingEntry, name?: string) =>
    [
      `${name ?? "My"} · ${entry.title}`,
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
