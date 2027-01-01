import { CalendarDays, Clock3, Dumbbell, FilePlus, MoreVertical, Pause, Play, Plus, Save, Timer, Trash2, X } from "lucide-react";
import { exerciseDisplayName, type GuidedExercise } from "../exercises/ExerciseGuide";
import { ExerciseGif } from "../exercises/ExerciseGif";
import { useLanguage } from "../../lib/language";
import { formatMessage, formatTrainingCount } from "../../lib/format-count";
import { useApi } from "../../lib/api-context";
import { activityTypes, activityLabel, gpsActivities, gpsVariant, isGpsActivity, type ActivityType } from "../../lib/activity-types";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field, SelectField, TextField } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { ExercisePicker } from "./ExercisePicker";
import { ExerciseMultiSelect } from "./ExerciseMultiSelect";
import { CountControl } from "./CountControl";
import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { useOpenExercise } from "./ExerciseRoute";
import { SetTimer } from "./SetTimer";
import { programExamples } from "./programs/program-day";
import { defaultRestSeconds } from "./workout-duration";

export type ExerciseOption = GuidedExercise & { id: string; category?: string; movementFocus?: string | null };
export type WorkoutMeasurementType = "REPS" | "TIME";
export type WorkoutSetInput = { reps: number; weight: number | null; isBodyweight?: boolean; isCompleted?: boolean };
export type WorkoutInput = { title: string; scheduledAt: string; comments: string; activityType?: ActivityType; activityVariant?: string | null; distanceKm?: number | null; durationSeconds?: number | null; status?: string; wasScheduled?: boolean; exercises: { exerciseId: string; isCompleted?: boolean; sets: number; reps: number; measurementType?: WorkoutMeasurementType; weight: number | null; isBodyweight?: boolean; setEntries?: WorkoutSetInput[]; restSeconds?: number; notes?: string | null }[] };
type SetEntry = { key: string; reps: string; weight: string; isBodyweight: boolean; isCompleted: boolean };
type Row = { notes?: string; noteOpen?: boolean; prefillWeight?: boolean; isCompleted: boolean; key: string; exerciseId: string; sets: string; reps: string; measurementType: WorkoutMeasurementType; weight: string; isBodyweight: boolean; restSeconds: string; setEntries: SetEntry[] };
let rowSequence = 0;
let setSequence = 0;
const nextRowKey = () => `exercise-row-${++rowSequence}`;
const nextSetKey = () => `set-row-${++setSequence}`;
const newSetEntry = (value: Partial<Omit<SetEntry, "key">> = {}): SetEntry => ({ key: nextSetKey(), reps: value.reps ?? "8", weight: value.weight ?? "", isBodyweight: value.isBodyweight ?? false, isCompleted: value.isCompleted ?? false });
const rowsFromInitial = (item: NonNullable<WorkoutInput["exercises"]>[number]): Row => {
  const fallbackWeight = item.weight && Number(item.weight) > 0 ? String(item.weight) : "";
  const initialReps = Number(item.reps) > 0 ? String(item.reps) : "";
  const setEntries = item.setEntries?.length
    ? item.setEntries.map(set => newSetEntry({ reps: Number(set.reps) > 0 ? String(set.reps) : "", weight: set.weight == null || Number(set.weight) <= 0 ? "" : String(set.weight), isBodyweight: set.isBodyweight ?? item.isBodyweight ?? false, isCompleted: set.isCompleted ?? item.isCompleted ?? false }))
    : Array.from({ length: Math.max(1, Number(item.sets) || 1) }, () => newSetEntry({ reps: initialReps, weight: fallbackWeight, isBodyweight: item.isBodyweight ?? false, isCompleted: item.isCompleted ?? false }));
  return { isCompleted: item.isCompleted ?? false, key: nextRowKey(), exerciseId: item.exerciseId, sets: String(setEntries.length), reps: initialReps, measurementType: item.measurementType ?? "REPS", weight: fallbackWeight, isBodyweight: item.isBodyweight ?? false, restSeconds: item.restSeconds === undefined ? "" : String(item.restSeconds), notes: item.notes ?? "", setEntries };
};
const newRow = (): Row => ({ isCompleted: false, key: nextRowKey(), exerciseId: "", sets: "3", reps: "8", measurementType: "REPS", weight: "", isBodyweight: false, restSeconds: "", setEntries: Array.from({ length: 3 }, () => newSetEntry()) });
const defaultSetSeconds = 30;
const newWorkoutBuilderRow = (measurementType: WorkoutMeasurementType = "REPS", isBodyweight = false): Row => {
  const reps = measurementType === "REPS" ? "12" : String(defaultSetSeconds);
  const setEntries = [newSetEntry({ reps, isBodyweight })];
  return { isCompleted: false, key: nextRowKey(), exerciseId: "", sets: "1", reps, measurementType, weight: "", isBodyweight, restSeconds: "", setEntries };
};
const rowsForInitial = (initial: Partial<WorkoutInput> | undefined, hideEmptyRow: boolean): Row[] => initial?.exercises
  ? initial.exercises.map(rowsFromInitial)
  : hideEmptyRow ? [] : [newRow()];
const toLocalDateTime = (value?: string) => {
  const date = value ? new Date(value) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const formatElapsed = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
type WorkoutDraft = { version: 1; title: string; activityType: ActivityType; scheduledAt: string; distance: string; duration: string; comments: string; status: string; rows: Row[]; timerElapsedMs: number; timerStartedAt: number | null; autoRest: boolean };
const readWorkoutDraft = (key?: string): WorkoutDraft | null => {
  if (!key) return null;
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as WorkoutDraft | null;
    if (value?.version !== 1 || typeof value.title !== "string" || !Array.isArray(value.rows) || value.rows.length > 100) return null;
    if (value.rows.some(row => typeof row.exerciseId !== "string" || !Array.isArray(row.setEntries) || row.setEntries.length > 100)) return null;
    return value;
  } catch { return null; }
};

export const WorkoutForm = ({ exercises, initial, onSubmit, submitting, error, submitLabel, scheduledSubmitLabel, onCancel, templateMode = false, programDay = false, scheduleMode, editLogMode = false, activityTypeLocked = false, startTimerOnOpen = false, showWorkoutTimer = true, fullWidthActions = false, draftKey, exercisePickerOpen, onExercisePickerOpenChange }: {
  exercises: ExerciseOption[]; initial?: Partial<WorkoutInput>; onSubmit: (value: WorkoutInput) => Promise<void>;
  submitting: boolean; error: string | null; submitLabel: string; scheduledSubmitLabel?: string; onCancel?: () => void; templateMode?: boolean; programDay?: boolean; scheduleMode?: "create" | "edit"; editLogMode?: boolean; activityTypeLocked?: boolean; startTimerOnOpen?: boolean; showWorkoutTimer?: boolean; fullWidthActions?: boolean; draftKey?: string; exercisePickerOpen?: boolean; onExercisePickerOpenChange?: (open: boolean) => void;
}) => {
  const { api } = useApi();
  const { t, locale } = useLanguage();
  const exerciseActionsName = useId();
  const [suggestions, setSuggestions] = useState<Record<string, { weight: number | string | null; isBodyweight: boolean } | null>>({});
  const [activityType, setActivityType] = useState<ActivityType>(initial?.activityType ?? "GYM");
  const [activityVariant, setActivityVariant] = useState(initial?.activityVariant ?? null);
  const [distance, setDistance] = useState(initial?.distanceKm?.toString() ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [scheduledAt, setScheduledAt] = useState(toLocalDateTime(initial?.scheduledAt));
  const [duration, setDuration] = useState(initial?.durationSeconds ? String(Number((initial.durationSeconds / 60).toFixed(4))) : "");
  const [comments, setComments] = useState(initial?.comments ?? "");
  const [notesOpen, setNotesOpen] = useState(!scheduleMode && Boolean(initial?.comments));
  const [status, setStatus] = useState(initial?.status ?? (initial?.activityType && initial.activityType !== "GYM" ? "COMPLETED" : "PENDING"));
  const [dateError, setDateError] = useState<string | null>(null);
  const [timerElapsedMs, setTimerElapsedMs] = useState(0);
  const [timerStartedAt, setTimerStartedAt] = useState<number | null>(null);
  const [timerNow, setTimerNow] = useState(() => Date.now());
  const [tool, setTool] = useState<"stopwatch" | "rest" | null>(null);
  const [optionsKey, setOptionsKey] = useState<string | null>(null);
  const [setTimer, setSetTimer] = useState<{ setKey: string; seconds: number; stopwatch?: boolean; rest?: boolean; autoStart?: boolean } | null>(null);
  const timerAudioRef = useRef<AudioContext | null>(null);
  const restedSets = useRef(new Set<string>());
  const [autoRest, setAutoRest] = useState(true);
  const [timerWarningOpen, setTimerWarningOpen] = useState(false);
  const [manualDurationError, setManualDurationError] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>(() => rowsForInitial(initial, activityTypeLocked || Boolean(scheduleMode) || editLogMode));
  const [exerciseSelectionOpen, setExerciseSelectionOpen] = useState(false);
  const openExercise = useOpenExercise();
  const [customExercises, setCustomExercises] = useState<ExerciseOption[]>([]);
  const [hydratedDraftKey, setHydratedDraftKey] = useState<string | null>(null);
  const allExercises = useMemo(() => [...exercises, ...customExercises], [exercises, customExercises]);
  const exercisesById = useMemo(() => new Map(allExercises.map(item => [item.id, item])), [allExercises]);
  const exerciseBuilder = (activityTypeLocked || Boolean(scheduleMode) || editLogMode) && activityType === "GYM";
  const activityLogStyle = fullWidthActions && activityTypeLocked && activityType !== "GYM" && !templateMode && !scheduleMode && !editLogMode;
  const splitDateTime = Boolean(scheduleMode || editLogMode);
  const planning = templateMode || (Boolean(scheduleMode) && status === "PENDING");
  const durationRequired = status === "COMPLETED" && activityType !== "GYM";
  const variantOptions = isGpsActivity(activityType) ? gpsActivities[activityType].variants : [];
  const retainUnspecified = (editLogMode || scheduleMode === "edit") && activityVariant == null;
  const selectedVariant = isGpsActivity(activityType) && !retainUnspecified ? gpsVariant(activityType, activityVariant) : null;

  useEffect(() => {
    const draft = readWorkoutDraft(draftKey);
    setActivityType(draft?.activityType ?? initial?.activityType ?? "GYM"); setDistance(draft?.distance ?? initial?.distanceKm?.toString() ?? "");
    setActivityVariant(initial?.activityVariant ?? null);
    setTitle(draft?.title ?? initial?.title ?? "");
    setScheduledAt(draft?.scheduledAt ?? toLocalDateTime(initial?.scheduledAt));
    setDuration(draft?.duration ?? (initial?.durationSeconds ? String(Number((initial.durationSeconds / 60).toFixed(4))) : ""));
    setComments(draft?.comments ?? initial?.comments ?? "");
    setNotesOpen(!scheduleMode && Boolean(initial?.comments));
    setStatus(draft?.status ?? initial?.status ?? (initial?.activityType && initial.activityType !== "GYM" ? "COMPLETED" : "PENDING"));
    const now = Date.now();
    setTimerElapsedMs(draft?.timerElapsedMs ?? 0); setTimerStartedAt(draft ? draft.timerStartedAt : startTimerOnOpen ? now : null); setTimerNow(now);
    setAutoRest(draft?.autoRest ?? true);
    setTimerWarningOpen(false);
    restedSets.current.clear();
    setSetTimer(null);
    setTool(null);
    setOptionsKey(null);
    setRows(draft ? draft.rows.map(row => ({ ...row, key: nextRowKey(), setEntries: row.setEntries.map(entry => ({ ...entry, key: nextSetKey() })) })) : rowsForInitial(initial, activityTypeLocked || Boolean(scheduleMode) || editLogMode));
    setHydratedDraftKey(draftKey ?? null);
  }, [initial, activityTypeLocked, templateMode, scheduleMode, editLogMode, startTimerOnOpen, draftKey]);

  useEffect(() => {
    if (!draftKey || hydratedDraftKey !== draftKey) return;
    const draft: WorkoutDraft = { version: 1, title, activityType, scheduledAt, distance, duration, comments, status, rows, timerElapsedMs, timerStartedAt, autoRest };
    try { window.sessionStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* Workout entry still works when storage is unavailable. */ }
  }, [draftKey, hydratedDraftKey, title, activityType, scheduledAt, distance, duration, comments, status, rows, timerElapsedMs, timerStartedAt, autoRest]);

  useEffect(() => {
    if (exercisePickerOpen !== undefined) setExerciseSelectionOpen(exercisePickerOpen);
  }, [exercisePickerOpen]);

  useEffect(() => () => {
    const audio = timerAudioRef.current;
    if (audio && audio.state !== "closed") void audio.close().catch(() => {});
    timerAudioRef.current = null;
  }, []);

  useEffect(() => {
    if (timerStartedAt === null) return;
    const syncTimer = () => setTimerNow(Date.now());
    const interval = window.setInterval(syncTimer, 1000);
    document.addEventListener("visibilitychange", syncTimer);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", syncTimer);
    };
  }, [timerStartedAt]);

  const exerciseKey = [...new Set(rows.map(row => row.exerciseId).filter(Boolean))].sort().join(",");
  useEffect(() => {
    if (planning || (!exerciseBuilder && status !== "COMPLETED") || !exerciseKey) return;
    let active = true;
    void Promise.all(exerciseKey.split(",").map(async id => {
      try {
        const result = await api.request<{ data: { weight: number | string | null; isBodyweight: boolean } | null }>(`/workouts/exercise-history/${id}`);
        if (!active) return;
        setSuggestions(current => ({ ...current, [id]: result.data }));
        const lastWeight = result.data?.weight;
        setRows(current => current.some(row => row.exerciseId === id && row.prefillWeight)
          ? current.map(row => {
            if (row.exerciseId !== id || !row.prefillWeight) return row;
            if (lastWeight == null || Number(lastWeight) <= 0) return { ...row, prefillWeight: false };
            const weight = String(lastWeight);
            return { ...row, prefillWeight: false, weight, setEntries: row.setEntries.map(set => ({ ...set, weight })) };
          })
          : current);
      } catch { /* Logging remains available when suggestions cannot load. */ }
    }));
    return () => { active = false; };
  }, [api, exerciseBuilder, exerciseKey, planning, status]);

  const syncRowToSetEntries = (row: Row, setEntries: SetEntry[]): Row => {
    const first = setEntries[0];
    return { ...row, setEntries, sets: String(setEntries.length), reps: first?.reps ?? row.reps, weight: first?.weight ?? "", isBodyweight: first?.isBodyweight ?? false, isCompleted: setEntries.length > 0 && setEntries.every(set => set.isCompleted) };
  };
  const updateRow = (index: number, field: "exerciseId" | "sets" | "reps" | "weight" | "restSeconds", value: string) => setRows((current) => current.map((row, rowIndex) => {
    if (rowIndex !== index) return row;
    if (field === "exerciseId" && row.exerciseId !== value) {
      const exercise = exercisesById.get(value);
      const isWeighted = /weighted/i.test(exercise ? exerciseDisplayName(exercise) : "");
      const isBodyweight = !isWeighted && (exercise?.guide?.equipment ?? []).some(item => /body\s*only|bodyweight/i.test(item));
      const measurementType: WorkoutMeasurementType = exercise?.category === "FLEXIBILITY" ? "TIME" : "REPS";
      const changedType = row.measurementType !== measurementType;
      return { ...row, exerciseId: value, notes: "", noteOpen: false, measurementType, weight: "", isBodyweight, reps: changedType ? "" : row.reps, setEntries: row.setEntries.map(set => ({ ...set, reps: changedType ? "" : set.reps, weight: "", isBodyweight, isCompleted: changedType ? false : set.isCompleted })) };
    }
    if (field === "sets") {
      const target = Math.min(100, Math.max(1, Number(value) || 1));
      const setEntries = [...row.setEntries];
      while (setEntries.length < target) {
        const previous = setEntries.at(-1) ?? newSetEntry({ reps: row.reps, weight: row.weight, isBodyweight: row.isBodyweight });
        setEntries.push(newSetEntry({ reps: previous.reps, weight: previous.weight, isBodyweight: previous.isBodyweight }));
      }
      return syncRowToSetEntries(row, setEntries.slice(0, target));
    }
    if (field === "reps") return syncRowToSetEntries(row, row.setEntries.map(set => ({ ...set, reps: value })));
    if (field === "weight") return syncRowToSetEntries(row, row.setEntries.map(set => ({ ...set, weight: value })));
    return { ...row, restSeconds: value };
  }));
  const updateSetEntry = (rowIndex: number, setIndex: number, update: Partial<Omit<SetEntry, "key">>) => setRows(current => current.map((row, index) => index === rowIndex ? syncRowToSetEntries(update.weight !== undefined ? { ...row, prefillWeight: false } : row, row.setEntries.map((set, index) => index === setIndex ? { ...set, ...update } : set)) : row));
  const updateMeasurementType = (rowKey: string, measurementType: WorkoutMeasurementType) => {
    const reps = exerciseBuilder ? (measurementType === "TIME" ? String(defaultSetSeconds) : "12") : "";
    setRows(current => current.map(row => row.key === rowKey && row.measurementType !== measurementType
      ? { ...row, measurementType, reps, isCompleted: false, setEntries: row.setEntries.map(set => ({ ...set, reps, isCompleted: false })) }
      : row));
  };
  const addSetEntry = (rowIndex: number) => setRows(current => current.map((row, index) => {
    if (index !== rowIndex || row.setEntries.length >= 100) return row;
    const previous = row.setEntries.at(-1) ?? newSetEntry({ reps: row.reps, weight: row.weight, isBodyweight: row.isBodyweight });
    return syncRowToSetEntries(row, [...row.setEntries, newSetEntry({ reps: previous.reps, weight: previous.weight, isBodyweight: previous.isBodyweight })]);
  }));
  const removeSetEntry = (rowIndex: number, setIndex: number) => setRows(current => current.map((row, index) => index === rowIndex && row.setEntries.length > 1 ? syncRowToSetEntries(row, row.setEntries.filter((_, itemIndex) => itemIndex !== setIndex)) : row));
  const addSelectedExercises = (selected: ExerciseOption[]) => {
    setCustomExercises(current => [...current.filter(item => !selected.some(exercise => exercise.id === item.id)), ...selected.filter(exercise => !exercises.some(item => item.id === exercise.id))]);
    setRows(current => {
      const next = [...current];
      for (const exercise of selected) {
        if (next.some(row => row.exerciseId === exercise.id)) continue;
        const isWeighted = /weighted/i.test(exerciseDisplayName(exercise));
        const isBodyOnly = !isWeighted && (exercise.guide?.equipment ?? []).some(item => /body\s*only|bodyweight/i.test(item));
        const measurementType: WorkoutMeasurementType = exercise.category === "FLEXIBILITY" ? "TIME" : "REPS";
        const emptyIndex = next.findIndex(row => !row.exerciseId);
        const row = {
          ...(exerciseBuilder ? newWorkoutBuilderRow(measurementType, isBodyOnly) : newRow()),
          exerciseId: exercise.id,
          prefillWeight: exerciseBuilder && !planning,
        };
        if (emptyIndex >= 0) next[emptyIndex] = { ...row, key: next[emptyIndex].key };
        else next.push(row);
      }
      return next;
    });
    setExerciseSelectionOpen(false);
    onExercisePickerOpenChange?.(false);
  };
  const openExercisePicker = () => {
    setExerciseSelectionOpen(true);
    onExercisePickerOpenChange?.(true);
  };
  const closeExercisePicker = () => {
    setExerciseSelectionOpen(false);
    onExercisePickerOpenChange?.(false);
  };
  const timerHasStarted = timerStartedAt !== null || timerElapsedMs > 0;
  const elapsedAt = (now: number) => timerElapsedMs + (timerStartedAt === null ? 0 : Math.max(0, now - timerStartedAt));
  const liveTimerSeconds = Math.floor(elapsedAt(timerNow) / 1000);
  const showFinishTimer = showWorkoutTimer && exerciseBuilder && !templateMode && status === "COMPLETED";
  const pauseTimer = () => {
    if (timerStartedAt === null) return;
    const now = Date.now();
    const elapsed = Math.max(1, now - timerStartedAt);
    setTimerElapsedMs(current => current + elapsed);
    setTimerStartedAt(null);
    setTimerNow(now);
  };
  const resumeTimer = () => { const now = Date.now(); setTimerNow(now); setTimerStartedAt(now); };
  const startTimer = () => { setStatus("COMPLETED"); setScheduledAt(toLocalDateTime()); setDuration(""); resumeTimer(); };
  const saveWorkout = async (manualDurationSeconds?: number) => {
    if (!templateMode && status === "COMPLETED" && new Date(scheduledAt).getTime() > Date.now()) {
      setDateError("Future workouts cannot be completed. Choose the current time or an earlier date and time, or save as Scheduled.");
      return;
    }
    setDateError(null);
    const timerSecondsAtSave = timerHasStarted ? Math.max(1, Math.floor(elapsedAt(Date.now()) / 1000)) : null;
    await onSubmit({
      title,
      activityType,
      activityVariant: templateMode ? undefined : selectedVariant?.id ?? null,
      distanceKm: activityType !== "GYM" && activityType !== "YOGA" && distance ? Number(distance) : null,
      scheduledAt: new Date(scheduledAt).toISOString(),
      comments,
      durationSeconds: manualDurationSeconds ?? timerSecondsAtSave ?? (duration ? Math.round(Number(duration) * 60) : null),
      status,
      wasScheduled: Boolean(scheduleMode || initial?.wasScheduled),
      exercises: (activityType === "GYM" ? rows.filter((row) => row.exerciseId) : []).map((row) => ({
        exerciseId: row.exerciseId,
        isCompleted: !planning && row.setEntries.length > 0 && row.setEntries.every(set => set.isCompleted),
        sets: row.setEntries.length,
        reps: Number(row.reps),
        measurementType: row.measurementType,
        weight: !row.weight.trim() || Number(row.weight) === 0 ? null : Number(row.weight),
        isBodyweight: row.isBodyweight,
        setEntries: row.setEntries.map(set => ({ reps: Number(set.reps), weight: !set.weight.trim() || Number(set.weight) === 0 ? null : Number(set.weight), isBodyweight: set.isBodyweight, isCompleted: !planning && set.isCompleted })),
        ...(row.restSeconds ? { restSeconds: Number(row.restSeconds) } : {}),
        ...(row.notes?.trim() ? { notes: row.notes.trim() } : {}),
      })),
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (showFinishTimer && !timerHasStarted && !duration) {
      setManualDurationError(null);
      setTimerWarningOpen(true);
      return;
    }
    void saveWorkout();
  };
  const saveManualDuration = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const seconds = Number(fields.get("durationMinutes")) * 60 + Number(fields.get("durationSeconds"));
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 86400) {
      setManualDurationError("Enter a duration of up to 24 hours.");
      return;
    }
    setTimerWarningOpen(false);
    void saveWorkout(seconds || undefined);
  };

  const totalSets = rows.reduce((sum, row) => sum + ((row.exerciseId || exerciseBuilder) ? Number(row.sets || 0) : 0), 0);
  const totalVolumeKg = rows.reduce((workoutTotal, row) => workoutTotal + row.setEntries.reduce((setTotal, set) => {
    const weight = Number(set.weight);
    const reps = Number(set.reps);
    return row.measurementType === "REPS" && Number.isFinite(weight) && weight > 0 && Number.isFinite(reps) && reps > 0 ? setTotal + weight * reps : setTotal;
  }, 0), 0);
  const canTimeSets = showWorkoutTimer && !templateMode && !scheduleMode && !editLogMode;
  const liveWorkout = fullWidthActions && exerciseBuilder && canTimeSets;
  const startRest = (row: Row, setKey: string) => {
    const seconds = row.restSeconds === "" ? defaultRestSeconds : Number(row.restSeconds);
    if (canTimeSets && Number.isInteger(seconds) && seconds > 0 && seconds <= 100000) {
      setSetTimer({ setKey, seconds, rest: true, autoStart: true });
    }
  };
  const unlockTimerAudio = () => {
    if (typeof AudioContext === "undefined") return;
    try {
      const audio = timerAudioRef.current ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    } catch { /* Timers remain usable when audio is unavailable. */ }
  };
  const startNextSet = (row: Row, nextSet: SetEntry) => {
    if (row.measurementType === "TIME") {
      unlockTimerAudio();
      setSetTimer({ setKey: nextSet.key, seconds: Number(nextSet.reps) || defaultSetSeconds, autoStart: true });
    } else {
      setSetTimer(null);
      document.getElementById(`quantity-${nextSet.key}`)?.focus();
    }
  };
  const setGridColumns = planning
    ? "grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_24px] max-[380px]:grid-cols-[26px_minmax(0,1fr)_minmax(0,1fr)_22px]"
    : "grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_30px_32px] max-[380px]:grid-cols-[26px_minmax(0,1fr)_minmax(0,1fr)_28px_30px]";
  if (exerciseSelectionOpen) return <ExerciseMultiSelect existingIds={rows.map(row => row.exerciseId).filter(Boolean)} exercises={allExercises} onCancel={closeExercisePicker} onCreate={addSelectedExercises} workoutStyle={fullWidthActions && !scheduleMode && !templateMode} actionLabel={scheduleMode ? "Add exercises" : programDay ? "Add to day" : templateMode ? "Add to routine" : undefined} selectionKey={draftKey ? `${draftKey}:selection` : undefined} />;
  return <><form className={`${activityLogStyle ? "activity-log-form" : ""} ${templateMode && fullWidthActions ? "routine-page-form" : ""} ${fullWidthActions && exerciseBuilder && canTimeSets ? "workout-live-form" : ""} ${fullWidthActions && exerciseBuilder && (editLogMode || scheduleMode) ? "workout-edit-form" : ""} flex flex-col gap-5.5 [&_.label]:text-[11px] ${fullWidthActions ? "min-h-0 flex-1 !gap-0 overflow-hidden" : ""} ${exerciseBuilder ? "gap-4.5" : ""} ${templateMode ? "gap-6 max-md:gap-5 max-md:[&_.workout-session-fields_input]:text-base max-md:[&_.input]:text-base [&_.input]:h-12 [&_.input]:mt-2 [&_.input]:border-transparent [&_.input]:bg-soft [&_.input]:text-[15px] [&_.input:focus-visible]:outline-2 [&_.input:focus-visible]:outline-offset-2 [&_.input:focus-visible]:outline-accent [&_input[type=number]]:[appearance:textfield] [&_input[type=number]::-webkit-inner-spin-button]:appearance-none [&_input[type=number]::-webkit-inner-spin-button]:m-0 [&_input[type=number]::-webkit-outer-spin-button]:appearance-none [&_input[type=number]::-webkit-outer-spin-button]:m-0" : ""}`} onSubmit={submit}>
    <div className={fullWidthActions ? "flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto overscroll-contain pb-4" : "contents"}>
    {activityLogStyle && <p className="text-sm leading-relaxed text-muted">{t("Choose your activity and record your session.")}</p>}
    <div className="flex min-w-0 flex-col gap-5.5 max-md:gap-5 max-md:[&_.field_input]:!rounded-lg max-md:[&_.field_input]:!border max-md:[&_.field_input]:!border-line max-md:[&_.field_input]:!bg-surface max-md:[&_.field_input]:!min-h-12 max-md:[&_.themed-select-trigger]:!min-h-12 max-md:[&_.themed-select-trigger]:!rounded-lg max-md:[&_.field_textarea]:!border max-md:[&_.field_textarea]:!border-line max-md:[&_.field_textarea]:!bg-surface">
    <section className={`grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 max-md:grid-cols-1 [&>.field:first-of-type]:col-span-full ${exerciseBuilder ? "workout-session-fields grid-cols-1 gap-4 [&_.field>label]:!text-xs [&_.field>label]:!font-medium [&_.field_input]:!h-12 [&_.field_input]:!rounded-xl" : ""} ${templateMode ? "grid-cols-1 gap-4.5" : ""}`}><h3 className={activityLogStyle ? "col-span-full text-base font-semibold" : "sr-only"}>{activityLogStyle ? t("Session details") : t("Plan your session")}</h3>
      {!activityTypeLocked && <SelectField label={t("Activity type")} value={activityType} onChange={value => {
        const next = value as ActivityType;
        setActivityType(next);
        setActivityVariant(isGpsActivity(next) ? gpsVariant(next).id : null);
        if (!templateMode && !initial?.status) setStatus(next === "GYM" ? "PENDING" : "COMPLETED");
      }} options={activityTypes.map(item => ({ value: item.id, label: item.label }))} />}
      {!templateMode && variantOptions.length > 1 && <SelectField label={t("Variant")} value={selectedVariant?.id ?? ""} onChange={value => setActivityVariant(value || null)}
        options={[...(retainUnspecified ? [{ value: "", label: t("Unspecified") }] : []), ...variantOptions.map(option => ({ value: option.id, label: t(option.label) }))]} />}
      <Field className={exerciseBuilder ? "[&>label]:text-[13px] [&>label]:font-semibold" : ""} label={programDay ? t("Day name") : templateMode ? t("Routine name") : activityType === "GYM" ? t("Workout name") : t("Session name")} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={activityType === "GYM" ? (templateMode ? t("e.g. Push day, Upper body, Strength") : t("e.g. Monday push day")) : `e.g. Morning ${activityLabel(activityType).toLowerCase()}`} required maxLength={200} />
      {splitDateTime ? <section className="col-span-full grid min-w-0 gap-3">
        <div role="group" aria-label={t("Date and time")} className="grid min-w-0 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-2 [&_.field]:gap-1 [&_input]:!px-2 [&_input]:!text-sm">
          <Field label={t("Date")} type="date" required value={scheduledAt.split("T")[0]}
            onChange={event => setScheduledAt(`${event.target.value}T${scheduledAt.split("T")[1] ?? ""}`)} />
          <Field label={t("Time")} type="time" required value={scheduledAt.split("T")[1] ?? ""}
            onChange={event => setScheduledAt(`${scheduledAt.split("T")[0]}T${event.target.value}`)} />
        </div>
        <Field label={durationRequired ? t("Duration in minutes") : t("Duration in minutes (optional)")} required={durationRequired} type="number" inputMode="decimal" min="0.01" max="1440" step="any"
          value={duration} onChange={event => setDuration(event.target.value)} placeholder="e.g. 45" />
      </section> : !templateMode && !exerciseBuilder && <Field label={t("Date and time")} type="datetime-local" max={status === "COMPLETED" ? toLocalDateTime() : undefined} value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required />}
      {(scheduleMode === "edit" || editLogMode || (!scheduleMode && !templateMode && !exerciseBuilder)) &&
        <SelectField label={t("Session status")} value={status} onChange={setStatus}
          options={[{ value: "PENDING", label: t("Scheduled") }, { value: "COMPLETED", label: t("Completed") }]} />}
    </section>
    {fullWidthActions && canTimeSets && exerciseBuilder && <section className="workout-live-panel" aria-label={t("Workout timer and session summary")}>
      <h3>{t("Workout timer")}</h3>
      <div className="workout-live-clock"><strong className={liveTimerSeconds >= 6000 ? "long-duration" : undefined}>{formatElapsed(liveTimerSeconds)}</strong>
        <button type="button" onClick={timerStartedAt !== null ? pauseTimer : timerHasStarted ? resumeTimer : startTimer}>
          {timerStartedAt !== null ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
          {timerStartedAt !== null ? t("Pause") : timerHasStarted ? t("Resume") : t("Start workout")}
        </button>
      </div>
      <dl><div><dt>{t("Sets")}</dt><dd>{totalSets}</dd></div><div><dt>{t("Volume")}</dt><dd>{totalVolumeKg.toLocaleString(locale, { maximumFractionDigits: 1 })} kg</dd></div></dl>
      <label><input type="checkbox" checked={autoRest} onChange={event => { setAutoRest(event.target.checked); if (!event.target.checked && setTimer?.rest) setSetTimer(null); }} />{t("Auto rest between sets")}</label>
    </section>}
    {showWorkoutTimer && exerciseBuilder && !templateMode && !(fullWidthActions && canTimeSets) && (
      <section aria-label={t("Workout timer and session summary")} className="workout-live-timer overflow-hidden rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 p-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Timer size={19} aria-hidden="true" /></span>
            <div>
              <h3 className="text-xs font-medium text-muted">{t("Workout timer")}</h3>
              <p className="mt-0.5 font-mono text-xl leading-none font-semibold tabular-nums text-ink">
                {formatElapsed(liveTimerSeconds)}
              </p>
            </div>
          </div>
          {timerStartedAt !== null ? (
            <Button className="min-h-11 shrink-0 rounded-lg px-3 text-xs" variant="outline" type="button" onClick={pauseTimer}><Pause size={15} aria-hidden="true" />{t("Pause")}</Button>
          ) : timerHasStarted ? (
            <Button className="min-h-11 shrink-0 rounded-lg px-3 text-xs" type="button" onClick={resumeTimer}><Play size={15} aria-hidden="true" />{t("Resume")}</Button>
          ) : (
            <Button className="min-h-11 shrink-0 rounded-lg px-3 text-xs" type="button" onClick={startTimer}>
              <Play size={15} aria-hidden="true" />{t("Start workout")}
            </Button>
          )}
        </div>
        <dl className="grid grid-cols-2 items-center gap-2 px-3.5 pb-2.5 pt-1 text-xs">
          <div className="flex items-center justify-center gap-1.5"><dt className="text-muted">{t("Sets")}</dt><dd className="font-semibold tabular-nums text-ink">{totalSets}</dd></div>
          <div className="flex items-center justify-center gap-1.5"><dt className="text-muted">{t("Volume")}</dt><dd className="font-semibold tabular-nums text-ink">{totalVolumeKg.toLocaleString(locale, { maximumFractionDigits: 1 })} kg</dd></div>
        </dl>
        {canTimeSets && <label className="flex min-h-11 items-center gap-2 px-3.5 text-xs text-muted"><input type="checkbox" className="size-4 accent-accent" checked={autoRest} onChange={event => { setAutoRest(event.target.checked); if (!event.target.checked && setTimer?.rest) setSetTimer(null); }} />{t("Auto rest between sets")}</label>}
      </section>
    )}
    {canTimeSets && exerciseBuilder && <div className="grid grid-cols-2 gap-2">
      <button type="button" className="flex min-h-11 items-center justify-center gap-2 bg-surface text-sm font-semibold" onClick={() => setTool("stopwatch")}>
        <Timer size={17} className="text-accent" />{t("Stopwatch")}
      </button>
      <button type="button" className="flex min-h-11 items-center justify-center gap-2 bg-surface text-sm font-semibold" onClick={() => setTool("rest")}>
        <Clock3 size={17} className="text-accent" />{t("Rest timer")}
      </button>
      {tool && <SetTimer key={tool} setNumber={0} seconds={90} rest={tool === "rest"} stopwatch={tool === "stopwatch"}
        audioRef={timerAudioRef} unlockAudio={unlockTimerAudio} onClose={() => setTool(null)} onComplete={() => setTool(null)} />}
    </div>}
    {activityType === "GYM" && <section className={`workout-exercises flex flex-col gap-3.5 ${templateMode ? "border-0 pt-0" : ""}`}><div className={`flex flex-wrap items-center justify-between gap-3 ${exerciseBuilder ? "pt-1" : templateMode ? "mb-3.5" : "border-t border-line pt-5"}`}><div><h3 className="text-lg font-semibold tracking-tight">{t("Exercises")}</h3>{(!exerciseBuilder || rows.length > 0) && <span className="mt-1 block text-xs text-muted">{formatTrainingCount(locale, rows.filter(row => row.exerciseId).length, "exercise")} · {formatTrainingCount(locale, totalSets, "set")}</span>}</div><div className="flex items-center gap-2">{exerciseBuilder && <Button className="workout-note-toggle min-h-9 rounded-lg border-line px-3 text-xs text-ink" variant="outline" type="button" aria-expanded={notesOpen} onClick={() => setNotesOpen(open => !open)}>{fullWidthActions && canTimeSets ? <Plus size={14} /> : <FilePlus size={15} className="text-accent" />}{notesOpen ? t("Close note") : comments.trim() ? t("Edit note") : t("Note")}</Button>}{!exerciseBuilder && <Button className="min-h-10 shrink-0 rounded-lg border-accent/70 px-3 text-xs text-accent hover:bg-action/10 max-md:min-h-11" variant="outline" type="button" disabled={submitting} onClick={() => setRows((current) => [...current, newRow()])}><Plus size={17} />{t("Add exercise")}</Button>}</div></div>
      {exerciseBuilder && notesOpen && <TextField className="[&_textarea]:min-h-20" label={programDay ? t("Day note") : templateMode ? t("Routine note") : t("Session note")} value={comments} onChange={event => setComments(event.target.value)} placeholder={t("What do you want to remember?")} rows={2} maxLength={2000} />}
      {rows.map((row, index) => {
        const selectedExercise = exercisesById.get(row.exerciseId);
        const toggleExerciseNote = () => setRows(current => current.map(item =>
          item.key === row.key ? { ...item, noteOpen: !item.noteOpen } : item));
        return <fieldset key={row.key} className={`exercise-edit-card min-w-0 ${exerciseBuilder ? "border-b border-line/80 pb-4" : ""} ${templateMode && !exerciseBuilder ? "mb-3 rounded-xl border border-line bg-surface p-4.5 max-md:p-3.5" : ""} ${row.isCompleted ? "exercise-edit-complete" : ""}`} disabled={submitting}>
        <legend className="sr-only">{formatMessage(t("Exercise {number}"), { number: index + 1 })}</legend>
        <div className={`flex items-center gap-2.5 ${exerciseBuilder ? "mb-3 border-b border-line/80 pb-3" : "mb-3"}`}>
          {exerciseBuilder && <button type="button" disabled={!selectedExercise} onClick={() => selectedExercise && openExercise(selectedExercise)} aria-label={selectedExercise ? formatMessage(t("View {name} details"), { name: exerciseDisplayName(selectedExercise) }) : t("Exercise details unavailable")} className="grid size-18 shrink-0 place-items-center overflow-hidden bg-canvas [&>img]:size-full [&>img]:rounded-none [&>img]:object-cover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default"><ExerciseGif name={selectedExercise ? programExamples(selectedExercise.name)[0] ?? selectedExercise.name : ""} animationUrl={selectedExercise?.guide?.animationUrl} medium /></button>}
          {!exerciseBuilder && <span className="grid size-7.5 shrink-0 place-items-center rounded-lg bg-accent-soft text-[11px] font-[750] text-moss">{String(index + 1).padStart(2, "0")}</span>}
          <div className="min-w-0 flex-1"><h4 className={`${exerciseBuilder ? "text-sm tracking-tight text-accent" : "text-sm"} wrap-anywhere font-semibold leading-tight`}>{exerciseBuilder ? selectedExercise ? exerciseDisplayName(selectedExercise) : t("Choose an exercise") : templateMode ? selectedExercise?.name ?? t("Choose an exercise") : formatMessage(t("Exercise {number}"), { number: index + 1 })}</h4><p className="mt-1 text-[11px] text-muted">{formatTrainingCount(locale, row.setEntries.length, "set")} · {row.reps ? `${row.reps} ${t(row.measurementType === "TIME" ? "sec" : "reps")}` : t(row.measurementType === "TIME" ? "Time to log" : "Reps to log")} · {exerciseWeightLabel({ weight: row.weight, isBodyweight: row.isBodyweight }, locale, t)}</p></div>
          {!exerciseBuilder && <Button type="button" variant="ghost" size="icon" disabled={!row.exerciseId} title={row.notes?.trim() ? "Edit exercise note" : "Add exercise note"}
            aria-label={`${row.notes?.trim() ? "Edit" : "Add"} note for ${selectedExercise ? exerciseDisplayName(selectedExercise) : `exercise ${index + 1}`}`}
            aria-expanded={Boolean(row.noteOpen)} className="shrink-0 text-accent" onClick={toggleExerciseNote}>
            <FilePlus size={16} aria-hidden="true" />
          </Button>}
          {liveWorkout || (fullWidthActions && (editLogMode || Boolean(scheduleMode))) ? <div className="flex shrink-0 text-accent">
            <button type="button" className="grid size-10 place-items-center" aria-expanded={Boolean(row.noteOpen)}
              aria-label={t(row.noteOpen ? "Hide note" : row.notes?.trim() ? "Edit note" : "Add note")} onClick={toggleExerciseNote}>
              <FilePlus size={18} />
            </button>
            <button type="button" className="grid size-10 place-items-center" aria-label={t("Delete exercise")}
              onClick={() => setRows(current => current.filter(item => item.key !== row.key))}>
              <X size={19} />
            </button>
          </div> : exerciseBuilder ? <details name={exerciseActionsName} className="relative shrink-0">
            <summary tabIndex={0} aria-label={formatMessage(t("Exercise {number} options"), { number: index + 1 })} className="grid size-11 cursor-pointer list-none place-items-center rounded-xl text-muted hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"><MoreVertical size={19} aria-hidden="true" /></summary>
            <div className="absolute top-full right-0 z-20 mt-1 grid w-44 rounded-xl border border-line bg-surface p-1 shadow-[0_8px_24px_#0005]">
              <button type="button" disabled={!row.exerciseId}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-ink hover:bg-soft disabled:opacity-50"
                onClick={event => {
                  event.currentTarget.closest("details")?.removeAttribute("open");
                  toggleExerciseNote();
                }}>
                <FilePlus size={16} className="text-accent" aria-hidden="true" />{row.noteOpen ? t("Hide note") : row.notes?.trim() ? t("Edit note") : t("Add note")}
              </button>
              <button className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-red-400 hover:bg-red-500/10" type="button" onClick={() => setRows(current => current.filter(item => item.key !== row.key))}><Trash2 size={16} aria-hidden="true" />{t("Delete exercise")}</button>
            </div>
          </details> : <Button type="button" variant="ghost" size="icon" aria-label={`Remove exercise ${index + 1}`} onClick={() => setRows(current => current.length > 1 ? current.filter(item => item.key !== row.key) : [newRow()])}><Trash2 size={17} /></Button>}
        </div>
        {row.noteOpen ? <TextField className="mb-3 [&_textarea]:min-h-16" label={t("Exercise note")} placeholder={t("Add a cue or reminder")}
          value={row.notes ?? ""} rows={2} maxLength={1000}
          onChange={event => {
            const notes = event.target.value;
            setRows(current => current.map(item => item.key === row.key ? { ...item, notes } : item));
          }} />
          : row.notes?.trim() && <p className="mb-3 whitespace-pre-wrap wrap-anywhere text-xs text-muted">{row.notes}</p>}
        <div className={`grid items-start gap-y-3.5 ${exerciseBuilder ? "grid-cols-3 gap-x-2" : "grid-cols-4 gap-x-3 max-md:grid-cols-2"} ${templateMode ? "gap-x-3 gap-y-4" : ""}`}>
          {!exerciseBuilder && <div className="col-span-full"><ExercisePicker exercises={allExercises} value={row.exerciseId} onChange={(id) => updateRow(index, "exerciseId", id)} /></div>}
          {exerciseBuilder ? <div className="col-span-full">
            <div className="mb-2 flex items-center justify-between gap-2">
              {liveWorkout || (fullWidthActions && (editLogMode || Boolean(scheduleMode))) ? <label className="inline-flex items-center gap-2 text-[11px] text-muted"><input className="size-4 accent-accent" type="checkbox" checked={row.isBodyweight} onChange={event => setRows(current => current.map(item => item.key === row.key ? { ...item, isBodyweight: event.target.checked, setEntries: item.setEntries.map(set => ({ ...set, isBodyweight: event.target.checked })) } : item))} />{t("Bodyweight")}</label> : <span className="text-[11px] font-medium text-muted">{t("Set type")}</span>}
              <div className="flex rounded-lg bg-soft p-0.5" role="group" aria-label={t("Exercise set type")}>
                <button type="button" aria-pressed={row.measurementType === "REPS"} onClick={() => updateMeasurementType(row.key, "REPS")} className="min-h-8 rounded-md px-2.5 text-[11px] font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink">{t("Reps")}</button>
                <button type="button" aria-pressed={row.measurementType === "TIME"} onClick={() => updateMeasurementType(row.key, "TIME")} className="inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink"><Timer size={13} aria-hidden="true" />{t("Time")}</button>
              </div>
            </div>
            <div className={`workout-set-grid grid ${setGridColumns} items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[.06em] text-subtle max-[380px]:gap-1`}>
              <span>{t("Set")}</span><span>{row.isBodyweight ? t("Added kg") : t("Weight (kg)")}</span><span>{row.measurementType === "TIME" ? t("Time (sec)") : t("Reps")}</span>
              {!planning && <label className="grid size-8 place-items-center" title={t("Mark all sets complete")}>
                <input type="checkbox" className="size-5 accent-accent"
                  aria-label={formatMessage(t("All sets complete for {name}"), { name: selectedExercise ? exerciseDisplayName(selectedExercise) : String(index + 1) })}
                  checked={row.setEntries.length > 0 && row.setEntries.every(set => set.isCompleted)}
                  ref={input => { if (input) input.indeterminate = row.setEntries.some(set => set.isCompleted) && !row.setEntries.every(set => set.isCompleted); }}
                  onChange={event => {
                    const checked = event.target.checked;
                    setRows(current => current.map(item => item.key === row.key
                      ? syncRowToSetEntries(item, item.setEntries.map(set => ({ ...set, isCompleted: checked }))) : item));
                    if (!checked && setTimer?.rest && row.setEntries.some(set => set.key === setTimer.setKey)) setSetTimer(null);
                  }} />
              </label>}
              <span className="sr-only">{canTimeSets ? t("Options") : t("Remove")}</span>
            </div>
            <div className="mt-2 grid gap-2">
              {row.setEntries.map((set, setIndex) => {
                const nextSet = row.setEntries.slice(setIndex + 1).find(entry => !entry.isCompleted);
                return <Fragment key={set.key}><div className={`workout-set-grid grid ${setGridColumns} items-center gap-2 border-b border-line/60 py-2 last:border-0 max-[380px]:gap-1.5`}>
                <span className="grid size-7 place-items-center rounded-lg bg-soft text-xs font-bold tabular-nums text-ink max-[380px]:size-6.5">{setIndex + 1}</span>
                <input className="h-9 min-w-0 w-full rounded-lg border border-line bg-surface px-1.5 text-center text-sm font-medium text-ink outline-none transition-colors placeholder:text-subtle focus-visible:border-accent/70 focus-visible:ring-2 focus-visible:ring-accent/10" type="number" inputMode="decimal" min="0" max="9999.99" step="0.01" aria-label={formatMessage(t(set.isBodyweight ? "Set {number} added weight in kilograms" : "Set {number} weight in kilograms"), { number: setIndex + 1 })} placeholder={set.isBodyweight ? "+ kg" : "—"} value={set.weight} onChange={event => updateSetEntry(index, setIndex, { weight: event.target.value })} />
                <input className="h-9 min-w-0 w-full rounded-lg border border-line bg-surface px-1.5 text-center text-sm font-medium text-ink outline-none transition-colors placeholder:text-subtle focus-visible:border-accent/70 focus-visible:ring-2 focus-visible:ring-accent/10" id={`quantity-${set.key}`} type="number" inputMode="numeric" min="1" max="100000" step="1" aria-label={formatMessage(t(row.measurementType === "TIME" ? "Set {number} duration in seconds" : "Set {number} reps"), { number: setIndex + 1 })} placeholder="—" value={set.reps} required onChange={event => updateSetEntry(index, setIndex, { reps: event.target.value })} />
                {!planning && <label className="grid size-8 place-items-center" title={formatMessage(t("Mark set {number} complete"), { number: setIndex + 1 })}><input className="size-5 accent-accent" type="checkbox" aria-label={formatMessage(t("Set {number} complete"), { number: setIndex + 1 })} checked={set.isCompleted} onChange={event => {
                  const checked = event.target.checked;
                  updateSetEntry(index, setIndex, { isCompleted: checked });
                  if (checked && canTimeSets && autoRest && !restedSets.current.has(set.key)) {
                    restedSets.current.add(set.key);
                    unlockTimerAudio();
                    startRest(row, set.key);
                  }
                  if (!checked && setTimer?.rest && setTimer.setKey === set.key) setSetTimer(null);
                }} /></label>}
                {canTimeSets ? <>
                  <button type="button" aria-haspopup="dialog" aria-label={formatMessage(t("Set {number} options"), { number: setIndex + 1 })}
                    className="grid h-11 w-8 place-items-center text-muted" onClick={() => setOptionsKey(set.key)}>
                    <MoreVertical size={18} />
                  </button>
                  {optionsKey === set.key && <Dialog open popup title={formatMessage(t("Set {number} options"), { number: setIndex + 1 })}
                    onOpenChange={() => setOptionsKey(null)} className="!rounded-none !bg-canvas" contentClassName="!mt-3 grid gap-2 [&>button]:flex [&>button]:min-h-12 [&>button]:items-center [&>button]:gap-3 [&>button]:bg-surface [&>button]:px-4 [&>button]:font-semibold [&_svg]:text-accent">
                    <button type="button" onClick={() => {
                      setOptionsKey(null);
                      setSetTimer({ setKey: set.key, seconds: 0, stopwatch: true });
                    }}><Timer size={18} />{t("Stopwatch")}</button>
                    <button type="button" onClick={() => {
                      setOptionsKey(null);
                      setSetTimer({ setKey: set.key, seconds: row.measurementType === "TIME" && Number(set.reps) > 0 ? Number(set.reps) : defaultSetSeconds });
                    }}><Timer size={18} />{t("Set timer")}</button>
                    <button type="button" onClick={() => {
                      setOptionsKey(null);
                      setSetTimer({ setKey: set.key, seconds: Number(row.restSeconds) || 90, rest: true });
                    }}><Clock3 size={18} />{t("Rest timer")}</button>
                    <button type="button" disabled={row.setEntries.length <= 1} className="disabled:opacity-40"
                      onClick={() => { setOptionsKey(null); removeSetEntry(index, setIndex); }}>
                      <Trash2 size={18} />{t("Remove set")}
                    </button>
                  </Dialog>}
                </> : <button className="grid size-7 place-items-center rounded-lg text-subtle transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-20" type="button" aria-label={formatMessage(t("Remove set {number}"), { number: setIndex + 1 })} disabled={row.setEntries.length <= 1} onClick={() => removeSetEntry(index, setIndex)}><Trash2 size={14} /></button>}
              </div>
              {setTimer?.setKey === set.key && <SetTimer
                key={setTimer.stopwatch ? "stopwatch" : setTimer.rest ? "rest" : "countdown"}
                stopwatch={setTimer.stopwatch} timed={row.measurementType === "TIME"}
                exerciseName={selectedExercise && exerciseDisplayName(selectedExercise)}
                setNumber={setIndex + 1} seconds={setTimer.seconds} rest={setTimer.rest} autoStart={setTimer.autoStart}
                audioRef={timerAudioRef} unlockAudio={unlockTimerAudio} onClose={() => setSetTimer(null)}
                onStartNext={nextSet ? () => startNextSet(row, nextSet) : undefined}
                onComplete={seconds => {
                  setRows(current => current.map(item => item.key === row.key
                    ? syncRowToSetEntries(item, item.setEntries.map(entry => entry.key === set.key
                      ? { ...entry, reps: item.measurementType === "TIME" ? String(seconds) : entry.reps, isCompleted: true }
                      : entry))
                    : item));
                  setSetTimer(null);
                  if (autoRest && !restedSets.current.has(set.key)) {
                    restedSets.current.add(set.key);
                    startRest(row, set.key);
                  }
                }}
              />}
              </Fragment>;
              })}
            </div>
            <div className="empty:hidden mt-2.5 flex min-h-8 flex-wrap items-center justify-between gap-2 px-1">
              {!liveWorkout && !(fullWidthActions && (editLogMode || Boolean(scheduleMode))) && <label className="inline-flex items-center gap-2 text-[11px] text-muted"><input className="size-4 accent-accent" type="checkbox" checked={row.isBodyweight} onChange={event => setRows(current => current.map(item => item.key === row.key ? { ...item, isBodyweight: event.target.checked, setEntries: item.setEntries.map(set => ({ ...set, isBodyweight: event.target.checked })) } : item))} />{t("Bodyweight")}</label>}
              {suggestions[row.exerciseId] && <button type="button" className="text-[11px] text-muted hover:text-ink" onClick={() => { const last = suggestions[row.exerciseId]; if (last) setRows(current => current.map(item => item.key === row.key ? { ...item, prefillWeight: false, weight: last.weight == null ? "" : String(last.weight), isBodyweight: last.isBodyweight, setEntries: item.setEntries.map(set => ({ ...set, weight: last.weight == null ? "" : String(last.weight), isBodyweight: last.isBodyweight })) } : item)); }}>{t("Use last")}: {exerciseWeightLabel(suggestions[row.exerciseId] ?? {}, locale, t)}</button>}
            </div>
          </div> : <>
            <div className="col-span-full flex items-center justify-between gap-3">
              <span className="text-[11px] font-medium text-muted">{t("Set type")}</span>
              <div className="flex rounded-lg bg-soft p-0.5" role="group" aria-label={t("Exercise set type")}>
                <button type="button" aria-pressed={row.measurementType === "REPS"} onClick={() => updateMeasurementType(row.key, "REPS")} className="min-h-8 rounded-md px-2.5 text-[11px] font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink">{t("Reps")}</button>
                <button type="button" aria-pressed={row.measurementType === "TIME"} onClick={() => updateMeasurementType(row.key, "TIME")} className="inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium text-muted aria-pressed:bg-surface aria-pressed:text-ink"><Timer size={13} aria-hidden="true" />{t("Time")}</button>
              </div>
            </div>
            <CountControl label={t("Sets")} value={row.sets} onChange={(value) => updateRow(index, "sets", value)} />
            <CountControl label={row.measurementType === "TIME" ? t("Seconds / set") : t("Reps / set")} value={row.reps} onChange={(value) => updateRow(index, "reps", value)} />
            <div className="exercise-weight-field"><Field label={`${row.isBodyweight ? "Added weight" : "Weight"} (kg) · optional`} type="number" inputMode="decimal" min="0" max="9999.99" step="0.01" value={row.weight} placeholder={row.isBodyweight ? "Additional load" : "Not recorded"} onChange={(event) => updateRow(index, "weight", event.target.value)} /><label className="mt-2 flex items-center gap-2 text-[11px] text-muted"><input type="checkbox" checked={row.isBodyweight} onChange={event => setRows(current => current.map(item => item.key === row.key ? { ...item, isBodyweight: event.target.checked, setEntries: item.setEntries.map(set => ({ ...set, isBodyweight: event.target.checked })) } : item))} />{t("Bodyweight")}</label>{!templateMode && status === "COMPLETED" && !row.weight && suggestions[row.exerciseId] && <button type="button" className="mt-2 text-left text-[11px] text-muted" onClick={() => { const last = suggestions[row.exerciseId]; if (last) setRows(current => current.map(item => item.key === row.key ? { ...item, prefillWeight: false, weight: last.weight == null ? "" : String(last.weight), isBodyweight: last.isBodyweight, setEntries: item.setEntries.map(set => ({ ...set, weight: last.weight == null ? "" : String(last.weight), isBodyweight: last.isBodyweight })) } : item)); }}>{t("Use last")}: {exerciseWeightLabel(suggestions[row.exerciseId] ?? {}, locale, t)}</button>}</div>
            <Field label={t("Rest (seconds)")} type="number" inputMode="numeric" min="0" step="1" placeholder={t("Optional")} value={row.restSeconds} onChange={(event) => updateRow(index, "restSeconds", event.target.value)} />
          </>}
        </div>
        {exerciseBuilder && <Button className="workout-add-set mt-2.5 min-h-11 w-full justify-center rounded-xl border-line bg-transparent text-sm text-ink hover:bg-soft" variant="outline" type="button" disabled={submitting || row.setEntries.length >= 100} onClick={() => addSetEntry(index)}><Plus className="text-accent" size={17} />{t("Add set")}</Button>}
        {!templateMode && !exerciseBuilder && <label className="mt-3 flex min-h-10 cursor-pointer items-center gap-2 border-t border-line pt-2.5 text-[11px] text-muted"><input type="checkbox" className="h-4 w-4 accent-moss" checked={row.isCompleted} onChange={(event) => setRows((current) => current.map((item) => item.key === row.key ? { ...item, isCompleted: event.target.checked, setEntries: item.setEntries.map(set => ({ ...set, isCompleted: event.target.checked })) } : item))} />{row.isCompleted ? "Exercise completed" : "Mark exercise complete"}</label>}
      </fieldset>;
      })}
      {exerciseBuilder && (
        <div className={rows.length ? "workout-add-exercise" : "workout-empty-exercises grid gap-3 rounded-xl border border-line bg-surface p-3.5"}>
          {rows.length === 0 && <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Dumbbell size={19} aria-hidden="true" /></span>
            <p className="text-sm text-muted">{t("No exercises added yet.")}<span className="workout-empty-hint">{t("Add your first exercise to start logging sets.")}</span></p>
          </div>}
          <Button className={`min-h-11 w-full justify-center rounded-lg text-sm font-semibold ${rows.length ? "border-dashed border-line bg-transparent text-ink hover:bg-soft" : "border-accent/25 bg-accent-soft text-accent hover:bg-soft"}`}
            variant="outline" type="button" disabled={submitting} onClick={openExercisePicker}>
            <Plus className="text-accent" size={18} aria-hidden="true" />{t("Add exercise")}
          </Button>
        </div>
      )}
    </section>}
    {activityLogStyle && <h3 className="text-base font-semibold">{t("Activity metrics")}</h3>}
    {!templateMode && activityType !== "GYM" && activityType !== "YOGA" && <Field label={t(selectedVariant?.manualOnly ? "Distance (km, optional)" : "Distance (km)")} type="number" inputMode="decimal" min="0.000001" max="9999.99" step="any" value={distance} onChange={(event) => setDistance(event.target.value)} required={status === "COMPLETED" && activityType !== "OTHER" && !selectedVariant?.manualOnly} placeholder="e.g. 5.00" />}
    {!templateMode && !scheduleMode && !editLogMode && !exerciseBuilder && <Field label={t("Workout duration (minutes)")} type="number" inputMode="decimal" min="0.1" max="1440" step="any" required={durationRequired} value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="e.g. 45" hint={t(status === "PENDING" ? "Optional when scheduling. Enter actual duration after training." : activityType === "GYM" ? "Optional. Total session duration." : "Total duration of this activity.")} />}
    {!exerciseBuilder && <details className={`border-t border-line [&_.field]:pt-2 ${templateMode ? "border-0 [&_summary]:min-h-8 [&_summary]:py-1.5 [&_summary]:text-subtle" : ""}`} open={templateMode && activityType !== "GYM" ? true : !scheduleMode && initial?.comments ? true : undefined}><summary className="min-h-11 cursor-pointer py-3.5 text-xs">{t(programDay ? "Day notes" : templateMode ? "Routine notes" : "Session notes")}<span className="float-right text-[10px] text-muted">{t('Optional')}</span></summary><TextField className="[&_textarea]:min-h-28 [&_textarea]:resize-none [&_textarea]:overflow-hidden [&_textarea]:[field-sizing:content]" label={t("Notes")} value={comments} onChange={(event) => setComments(event.target.value)} placeholder={t(templateMode && activityType !== "GYM" ? "Describe your session, intervals, target distance, or duration" : "Focus, reminders, or how you’re feeling")} rows={2} maxLength={2000} /></details>}
    </div>
    <Feedback error={dateError ?? error} loading={submitting} />
    {showFinishTimer && timerHasStarted && !(fullWidthActions && canTimeSets) && <p className="flex items-center gap-2 text-xs text-muted">
      <Timer size={15} className="shrink-0 text-accent" aria-hidden="true" />
      <span>{t("Elapsed time")} <strong className="ml-1 font-mono font-semibold tabular-nums text-ink">{formatElapsed(liveTimerSeconds)}</strong>{timerStartedAt === null && ` · ${t("Paused")}`}</span>
    </p>}
    </div>
    {(scheduleMode || editLogMode || !exerciseBuilder || canTimeSets || rows.some(row => row.exerciseId)) && <div className={`workout-form-actions flex shrink-0 flex-wrap items-center justify-between gap-3 pt-3 ${fullWidthActions ? "-mx-5 bg-canvas px-5 pb-[max(12px,env(safe-area-inset-bottom))] md:-mx-7 md:px-7" : templateMode ? "mt-1 pt-4" : "mt-1 border-t border-line pt-4"}`}>{!exerciseBuilder && <p className="text-[10px] leading-[1.7] text-subtle max-md:w-full">{activityType === "GYM" ? `${rows.filter((row) => row.exerciseId).length} ${rows.filter((row) => row.exerciseId).length === 1 ? "exercise" : "exercises"} · ${totalSets} sets` : templateMode ? `${activityLabel(activityType)} routine` : `${activityLabel(activityType)} · ${duration || 0} min`}</p>}<div className={`flex gap-2.5 max-md:w-full ${exerciseBuilder ? "w-full" : ""}`}>{onCancel && <Button className={`min-h-13 text-sm max-md:min-w-0 max-md:p-3 ${exerciseBuilder ? "flex-1 rounded-xl" : "flex-1 max-md:whitespace-normal"}`} type="button" variant="outline" disabled={submitting} onClick={onCancel}>{t("Cancel")}</Button>}<Button variant={fullWidthActions && exerciseBuilder && canTimeSets ? "outline" : "default"} className={`min-h-13 justify-center text-sm max-md:min-w-0 max-md:p-3 ${exerciseBuilder ? "flex-1 rounded-xl" : "flex-1 max-md:whitespace-normal"}`} type="submit" disabled={submitting || (programDay && !title.trim()) || (templateMode && exerciseBuilder && !rows.length)}>{scheduleMode ? <CalendarDays size={16} aria-hidden="true" /> : !exerciseBuilder ? <Save size={15} aria-hidden="true" /> : null}{submitting ? (templateMode ? t("Saving routine…") : t("Saving workout…")) : status === "PENDING" && !templateMode ? t(scheduledSubmitLabel ?? submitLabel) : fullWidthActions && exerciseBuilder && canTimeSets && submitLabel === "Finish" ? t("Finish workout") : t(submitLabel)}</Button></div></div>}
  </form>
  <Dialog open={timerWarningOpen} onOpenChange={setTimerWarningOpen} title={t("Timer hasn’t started")} popup contentClassName="!mt-3">
    <form className="grid gap-3.5" onSubmit={saveManualDuration} onChange={() => setManualDurationError(null)}>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-xs font-medium text-muted">{t("Duration (optional)")}</legend>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t("Minutes")} name="durationMinutes" type="number" inputMode="numeric" min="0" max="1440" step="1" placeholder="0" />
          <Field label={t("Seconds")} name="durationSeconds" type="number" inputMode="numeric" min="0" max="59" step="1" placeholder="0" />
        </div>
      </fieldset>
      {manualDurationError && <p role="alert" className="text-xs text-accent">{manualDurationError}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" className="min-h-11 min-w-0 justify-center px-2 text-xs"
          onClick={() => { setTimerWarningOpen(false); startTimer(); }}>{t("Start timer")}</Button>
        <Button type="submit" className="min-h-11 min-w-0 justify-center px-2 text-xs">{t("Finish")}</Button>
      </div>
    </form>
  </Dialog>

  </>;
};
