import { useLanguage } from "../../lib/language";
import { useEffect, useRef, useState } from "react";
import { CalendarPlus, ChevronDown, Layers3, MoreVertical, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { useDataRevision } from "../../lib/data-sync";
import { notify } from "../../lib/notifications";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { estimatedWorkoutMinutes, formatWorkoutTime } from "./workout-duration";
import type { ExerciseOption, WorkoutInput, WorkoutMeasurementType } from "./WorkoutForm";
import type { WorkoutTemplate } from "./routines/SavedWorkouts";
import { useWorkoutTemplates } from "./routines/useWorkoutTemplates";
import { WarmupGuide } from "./programs/WarmupGuide";

export type QuickWorkoutSplit = {
  id: string;
  title: string;
  focus: string;
  exercises: { name: string; sets: number; reps: number; isBodyweight?: boolean; measurementType?: WorkoutMeasurementType; restSeconds?: number; notes?: string }[];
};

type QuickStartCard = {
  id: string;
  title: string;
  subtitle: string;
  detail: string;
  ariaLabel: string;
  disabled?: boolean;
  onSelect: () => void;
};

export const quickWorkoutSplits: QuickWorkoutSplit[] = [
  { id: "push", title: "Push", focus: "Chest · shoulders · triceps", exercises: [{ name: "Barbell Bench Press", sets: 3, reps: 6 }, { name: "Incline Dumbbell Press", sets: 3, reps: 8 }, { name: "Barbell Military Press", sets: 3, reps: 6 }, { name: "Dumbbell Lateral Raise", sets: 4, reps: 12 }, { name: "Straight Bar Triceps Pushdown", sets: 3, reps: 10 }] },
  { id: "pull", title: "Pull", focus: "Back · biceps", exercises: [{ name: "Weighted Pull-ups", sets: 3, reps: 6, isBodyweight: true }, { name: "Barbell Bent-Over Row", sets: 3, reps: 6 }, { name: "Lat Pulldown - Overhand Grip", sets: 3, reps: 8 }, { name: "Seated Cable Row", sets: 3, reps: 10 }, { name: "Face Pull", sets: 3, reps: 12 }, { name: "Barbell Bicep Curl", sets: 3, reps: 8 }] },
  { id: "legs", title: "Legs", focus: "Quads · hamstrings · calves", exercises: [{ name: "Barbell Back Squat", sets: 3, reps: 6 }, { name: "Romanian Deadlift", sets: 3, reps: 8 }, { name: "Leg Press", sets: 3, reps: 10 }, { name: "Seated Leg Curl", sets: 3, reps: 10 }, { name: "Standing Calf Raise", sets: 4, reps: 15 }] },
  { id: "fullbody", title: "Full body", focus: "Upper · lower · core", exercises: [{ name: "Barbell Back Squat", sets: 3, reps: 8 }, { name: "Barbell Bench Press", sets: 3, reps: 8 }, { name: "Lat Pulldown - Overhand Grip", sets: 3, reps: 10 }, { name: "Seated Dumbbell Shoulder Press", sets: 3, reps: 10 }, { name: "Seated Leg Curl", sets: 2, reps: 10 }, { name: "Seated Calf Raise", sets: 3, reps: 15 }, { name: "Cable Crunch", sets: 2, reps: 12 }] },
  { id: "chest", title: "Chest", focus: "Chest · pressing", exercises: [{ name: "Barbell Bench Press", sets: 4, reps: 5 }, { name: "Incline Dumbbell Press", sets: 3, reps: 8 }, { name: "Flat Dumbbell Press", sets: 3, reps: 8 }, { name: "Cable Chest Fly", sets: 3, reps: 12 }, { name: "Chest Dips", sets: 3, reps: 8 }] },
  { id: "back", title: "Back", focus: "Lats · upper back", exercises: [{ name: "Weighted Pull-ups", sets: 3, reps: 6, isBodyweight: true }, { name: "Barbell Bent-Over Row", sets: 3, reps: 6 }, { name: "Lat Pulldown - Overhand Grip", sets: 3, reps: 8 }, { name: "Seated Cable Row", sets: 3, reps: 10 }, { name: "Face Pull", sets: 3, reps: 12 }] },
  { id: "shoulders", title: "Shoulders", focus: "Delts · upper back", exercises: [{ name: "Barbell Military Press", sets: 3, reps: 6 }, { name: "Dumbbell Lateral Raise", sets: 4, reps: 12 }, { name: "Cable Rear Delt Fly", sets: 3, reps: 12 }, { name: "Dumbbell Rear Delt Fly", sets: 3, reps: 12 }, { name: "Face Pull", sets: 3, reps: 12 }] },
  { id: "arms", title: "Arms", focus: "Biceps · triceps", exercises: [{ name: "Barbell Bicep Curl", sets: 3, reps: 8 }, { name: "Hammer Curl", sets: 3, reps: 10 }, { name: "EZ Bar Curl", sets: 3, reps: 8 }, { name: "Straight Bar Triceps Pushdown", sets: 3, reps: 10 }, { name: "Overhead Cable Triceps Extension", sets: 3, reps: 10 }] },
  { id: "upper", title: "Upper", focus: "Chest · back · arms", exercises: [{ name: "Barbell Bench Press", sets: 4, reps: 5 }, { name: "Barbell Bent-Over Row", sets: 3, reps: 6 }, { name: "Barbell Military Press", sets: 3, reps: 6 }, { name: "Lat Pulldown - Overhand Grip", sets: 3, reps: 8 }, { name: "Dumbbell Lateral Raise", sets: 4, reps: 12 }, { name: "Straight Bar Triceps Pushdown", sets: 3, reps: 10 }, { name: "Barbell Bicep Curl", sets: 3, reps: 8 }] },
  { id: "lower", title: "Lower", focus: "Quads · glutes · hamstrings", exercises: [{ name: "Barbell Back Squat", sets: 4, reps: 5 }, { name: "Romanian Deadlift", sets: 3, reps: 8 }, { name: "Bulgarian Split Squat", sets: 3, reps: 8 }, { name: "Lying Leg Curl", sets: 3, reps: 10 }, { name: "Standing Calf Raise", sets: 4, reps: 15 }] },
  { id: "beginner-full", title: "Full body", focus: "Upper · lower · core", exercises: [{ name: "Goblet Squat", sets: 2, reps: 10 }, { name: "Flat Dumbbell Press", sets: 2, reps: 10 }, { name: "Seated Cable Row", sets: 2, reps: 10 }, { name: "Cable Crunch", sets: 2, reps: 12 }] },
  { id: "beginner-upper", title: "Upper", focus: "Chest · back · shoulders", exercises: [{ name: "Flat Dumbbell Press", sets: 2, reps: 10 }, { name: "Lat Pulldown - Overhand Grip", sets: 2, reps: 10 }, { name: "Seated Dumbbell Shoulder Press", sets: 2, reps: 10 }, { name: "Dumbbell Bicep Curl", sets: 2, reps: 12 }] },
  { id: "beginner-lower", title: "Lower", focus: "Quads · hamstrings · calves", exercises: [{ name: "Goblet Squat", sets: 2, reps: 10 }, { name: "Dumbbell Romanian Deadlift", sets: 2, reps: 10 }, { name: "Seated Leg Curl", sets: 2, reps: 12 }, { name: "Standing Calf Raise", sets: 2, reps: 12 }] },
  { id: "core", title: "Core", focus: "Abs · stability", exercises: [
    { name: "Plank", sets: 2, reps: 30, measurementType: "TIME", isBodyweight: true, restSeconds: 30 },
    { name: "Dead Bug", sets: 2, reps: 10, measurementType: "REPS", isBodyweight: true, restSeconds: 30, notes: "5 reps per side." },
    { name: "Bird Dog", sets: 2, reps: 10, measurementType: "REPS", isBodyweight: true, restSeconds: 30, notes: "5 reps per side." },
    { name: "Reverse Crunch", sets: 2, reps: 12, measurementType: "REPS", isBodyweight: true, restSeconds: 30 },
  ] },
];

const quickStartLevels = [
  { label: "Beginner", ids: ["beginner-full", "beginner-upper", "beginner-lower", "core"] },
  { label: "Intermediate", ids: ["push", "pull", "legs"] },
  { label: "Advanced", ids: ["upper", "lower", "chest", "back", "shoulders", "arms", "fullbody"] },
];

const preparationWorkouts: { label: string; action: string; split: QuickWorkoutSplit }[] = [
  {
    label: "After workout", action: "Cool-down",
    split: {
      id: "full-body-cooldown", title: "Full-body cool-down", focus: "After workout",
      exercises: [
        { name: "Seated Floor Hamstring Stretch", sets: 1, reps: 45, measurementType: "TIME", isBodyweight: true, restSeconds: 15 },
        { name: "On Your Side Quad Stretch", sets: 1, reps: 60, measurementType: "TIME", isBodyweight: true, restSeconds: 15, notes: "30 seconds per side." },
        { name: "Shoulder Stretch", sets: 1, reps: 60, measurementType: "TIME", isBodyweight: true, restSeconds: 15, notes: "30 seconds per side." },
        { name: "Calf Stretch Hands Against Wall", sets: 1, reps: 60, measurementType: "TIME", isBodyweight: true, restSeconds: 15, notes: "30 seconds per side." },
        { name: "Child's Pose", sets: 1, reps: 30, measurementType: "TIME", isBodyweight: true, restSeconds: 15 },
      ],
    },
  },
];


function RoutineActions({ routine, disabled, removing, onSchedule, onEdit, onRemove }: {
  routine: WorkoutTemplate;
  disabled: boolean;
  removing: boolean;
  onSchedule: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [above, setAbove] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const choose = (action: () => void) => { setOpen(false); action(); };
  const optionClass = "flex min-h-12 w-full items-center gap-3 px-3 text-left text-sm font-semibold transition-colors hover:bg-accent-soft focus-visible:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-45";
  return <div ref={root} className="relative shrink-0" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }}>
    <button ref={trigger} type="button" aria-label={`Options for ${routine.title}`} aria-expanded={open}
      className="grid size-10 place-items-center text-muted transition-colors hover:bg-soft hover:text-ink aria-expanded:bg-accent-soft aria-expanded:text-accent focus-visible:outline-2 focus-visible:outline-accent"
      onClick={() => {
        if (!open && trigger.current) {
          const rect = trigger.current.getBoundingClientRect();
          setAbove(window.innerHeight - rect.bottom < 220 && rect.top > window.innerHeight - rect.bottom);
        }
        setOpen(value => !value);
      }}>
      <MoreVertical size={19} aria-hidden="true" />
    </button>
    {open && <div className={`absolute right-0 z-40 w-56 bg-soft p-1.5 text-ink shadow-[0_10px_28px_#0007] ${above ? "bottom-full mb-1.5" : "top-full mt-1.5"}`}>
      <div className="px-3 pb-2 pt-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">{t("Routine options")}</p>
        <p className="mt-0.5 truncate text-sm font-semibold" title={routine.title}>{routine.title}</p>
      </div>
      <button type="button" disabled={disabled || removing} className={optionClass} onClick={() => choose(onSchedule)}>
        <CalendarPlus size={18} className="shrink-0 text-accent" aria-hidden="true" />{t("Schedule")}
      </button>
      <button type="button" disabled={disabled || removing} className={optionClass} onClick={() => choose(onEdit)}>
        <Pencil size={18} className="shrink-0 text-accent" aria-hidden="true" />{t("Edit routine")}
      </button>
      <div className="mx-3 my-1 border-t border-line" />
      <button type="button" disabled={removing} className={`${optionClass} text-[var(--danger)]`} onClick={() => choose(onRemove)}>
        <Trash2 size={18} className="shrink-0" aria-hidden="true" />{t("Remove routine")}
      </button>
    </div>}
  </div>;
}

const normalizeExerciseName = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

export function resolveQuickStartExercises(split: QuickWorkoutSplit, exercises: ExerciseOption[]): WorkoutInput["exercises"] {
  return split.exercises.flatMap(item => {
    const name = normalizeExerciseName(item.name);
    const exercise = exercises.find(option =>
      [option.name, ...(option.aliases ?? [])].some(candidate => normalizeExerciseName(candidate) === name));
    if (!exercise) return [];
    return [{
      exerciseId: exercise.id,
      sets: item.sets,
      reps: item.reps,
      measurementType: item.measurementType ?? (exercise.category === "FLEXIBILITY" ? "TIME" : "REPS"),
      weight: null,
      isBodyweight: item.isBodyweight ?? exercise.guide?.equipment.some(value => /body\s*only|bodyweight/i.test(value)),
      ...(item.restSeconds !== undefined && { restSeconds: item.restSeconds }),
      ...(item.notes && { notes: item.notes }),
    }];
  });
}

export function WorkoutDiscover({ onStart, onPrograms, onSchedule, onStartScheduledWorkout, onQuickStart, onStartRoutine, onCreateRoutine, onEditRoutine, exercises }: {
  onStart: () => void;
  onPrograms: () => void;
  onSchedule: (routine?: WorkoutTemplate) => void;
  onStartScheduledWorkout: (id: string) => void;
  onQuickStart: (split: QuickWorkoutSplit | WorkoutTemplate) => void;
  onStartRoutine: (routine: WorkoutTemplate) => void;
  onCreateRoutine: () => void;
  onEditRoutine: (routine: WorkoutTemplate) => void;
  exercises: ExerciseOption[];
}) {

  const { t } = useLanguage();
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const { templates, error, loading } = useWorkoutTemplates();
  const [nextWorkout, setNextWorkout] = useState<{ id: string; title: string; scheduledAt: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    api.request<{ data: { id: string; title: string; scheduledAt: string; activityType?: string }[] }>("/workouts?status=PENDING", { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        setNextWorkout(data.filter(workout => (!workout.activityType || workout.activityType === "GYM") && new Date(workout.scheduledAt).getTime() >= Date.now())
          .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))[0] ?? null);
      }).catch(() => { if (!controller.signal.aborted) setNextWorkout(null); });
    return () => controller.abort();
  }, [api, dataRevision]);
  const exercisesReady = exercises.length > 0;
  const [showAllRoutines, setShowAllRoutines] = useState(false);
  const [showAllQuickStarts, setShowAllQuickStarts] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [routineToRemove, setRoutineToRemove] = useState<WorkoutTemplate | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const routines = templates.filter(routine => (routine.activityType ?? "GYM") === "GYM");
  const removeRoutine = async (routine: WorkoutTemplate) => {
    if (removing) return;
    setRemoving(routine.id);
    setRemoveError(null);
    try {
      await api.request(`/workouts/templates/${encodeURIComponent(routine.id)}`, { method: "DELETE" });
      setRoutineToRemove(null);
      notify.success("Saved routine removed. Scheduled sessions are unchanged.");
    } catch (err) {
      setRemoveError(err instanceof Error ? err.message : "Could not remove routine");
    } finally {
      setRemoving(null);
    }
  };

  const quickCards: QuickStartCard[] = [
    {
      id: "warm-up", title: "Warm-up", subtitle: "Full body", detail: "Before workout",
      ariaLabel: "Choose a warm-up routine", onSelect: () => setWarmupOpen(true),
    },
    ...quickStartLevels.flatMap(level => level.ids.flatMap(id => {
      const split = quickWorkoutSplits.find(item => item.id === id);
      if (!split) return [];
      const resolved = resolveQuickStartExercises(split, exercises);
      const available = exercisesReady && resolved.length === split.exercises.length;
      const estimate = available ? estimatedWorkoutMinutes(resolved) : null;
      return [{
        id, title: split.title, subtitle: level.label,
        detail: estimate !== null ? formatWorkoutTime(estimate) : exercisesReady ? "Unavailable" : "Loading…",
        ariaLabel: `Start ${level.label.toLowerCase()} ${split.title} workout, ${split.exercises.length} exercises${estimate !== null ? `, about ${formatWorkoutTime(estimate)}` : ""}`,
        disabled: !available, onSelect: () => onQuickStart(split),
      }];
    })),
    ...preparationWorkouts.map(({ label, action, split }) => {
      const resolved = resolveQuickStartExercises(split, exercises);
      const available = exercisesReady && resolved.length === split.exercises.length;
      return {
        id: split.id, title: action, subtitle: "Full body",
        detail: exercisesReady && !available ? "Unavailable" : label,
        ariaLabel: `Start ${split.title}`, disabled: !available,
        onSelect: () => onQuickStart({ id: split.id, title: split.title, activityType: "GYM", comments: "", exercises: resolved }),
      };
    }),
  ];

  return (
    <div className="workout-discover grid gap-6">
      <div className="grid gap-3">
        <button type="button" onClick={() => nextWorkout ? onStartScheduledWorkout(nextWorkout.id) : onStart()}
          className="flex min-h-28 items-center justify-between gap-3 bg-action px-5 py-4 text-left text-on-bright transition-colors hover:bg-action-hover">
          <span className="min-w-0"><small className="block text-sm text-on-bright/80">{nextWorkout ? "Next workout" : "Ready to train"}</small><strong className="mt-1 block line-clamp-2 text-2xl leading-tight wrap-anywhere">{nextWorkout?.title ?? t("Start empty workout")}</strong><small className="mt-1 block text-xs text-on-bright/85">{nextWorkout ? prettyDate(nextWorkout.scheduledAt) : t("Add exercises as you go")}</small></span>
          <span className="grid size-12 shrink-0 place-items-center bg-white text-action"><Play size={20} fill="currentColor" aria-hidden="true" /></span>
        </button>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={onStart} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><Plus size={20} className="text-accent" aria-hidden="true" />Empty workout</button>
          <button type="button" onClick={onPrograms} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><Layers3 size={20} className="text-accent" aria-hidden="true" />{t("Programs")}</button>
          <button type="button" onClick={() => onSchedule()} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><CalendarPlus size={20} className="text-accent" aria-hidden="true" />{t("Schedule")}</button>
        </div>
      </div>

      <section aria-labelledby="saved-routines" className="grid">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 id="saved-routines" className="section-label">{t("Saved routines")}</h2>
          <button type="button" onClick={onCreateRoutine}
            className="inline-flex min-h-11 items-center gap-1 px-1 text-xs font-semibold text-accent hover:underline">
            <span aria-hidden="true">+</span>{t("New routine")}
          </button>
        </div>
        {error && <p className="text-xs text-muted" role="status">{error}</p>}
        {!loading && !error && routines.length === 0 && <p className="mt-3 bg-surface p-3 text-sm leading-relaxed text-muted">{t("No saved routines yet. Tap New routine to build one.")}</p>}
        {(showAllRoutines ? routines : routines.slice(0, 3)).map(routine => {
          const estimate = estimatedWorkoutMinutes(routine.exercises);
          return (
            <article key={routine.id} className="mt-2 flex min-h-[72px] w-full items-center justify-between gap-1.5 bg-surface px-3 py-2">
              <div className="min-w-0 flex-1">
                <h3 className="line-clamp-2 text-base font-semibold leading-tight wrap-anywhere">{routine.title}</h3>
                <p className="mt-1.5 text-[11px] leading-snug text-muted">
                  {routine.exercises.length} {routine.exercises.length === 1 ? "exercise" : "exercises"}{estimate !== null && <> · {formatWorkoutTime(estimate)}</>}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <RoutineActions routine={routine} disabled={!exercisesReady} removing={Boolean(removing)}
                  onSchedule={() => onSchedule(routine)} onEdit={() => onEditRoutine(routine)}
                  onRemove={() => { setRemoveError(null); setRoutineToRemove(routine); }} />
                <button type="button" onClick={() => onStartRoutine(routine)}
                  disabled={!exercisesReady || Boolean(removing)} aria-label={`Start ${routine.title}`}
                  title="Start routine"
                  className="grid size-11 shrink-0 place-items-center bg-action text-on-bright hover:bg-action-hover disabled:cursor-wait disabled:opacity-50">
                  <Play size={17} fill="currentColor" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
        {routines.length > 3 && <button type="button" aria-expanded={showAllRoutines}
          onClick={() => setShowAllRoutines(current => !current)}
          className="flex min-h-10 w-full items-center justify-center gap-1 rounded-lg text-xs font-semibold text-accent hover:bg-soft">
          {showAllRoutines ? t("Show less") : `${t("Show more")} (${routines.length - 3})`}
          <ChevronDown size={15} className={showAllRoutines ? "rotate-180" : ""} aria-hidden="true" />
        </button>}
      </section>

      <section aria-labelledby="quick-start-splits">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 id="quick-start-splits" className="section-label">{t("Quick start")}</h2>
          {quickCards.length > 8 && <button type="button" aria-expanded={showAllQuickStarts} aria-controls="quick-start-grid"
            onClick={() => setShowAllQuickStarts(current => !current)}
            className="min-h-11 px-1 text-xs font-semibold text-accent hover:underline">
            {showAllQuickStarts ? t("Show less") : `${t("See more")} (${quickCards.length - 8})`}
          </button>}
        </div>
        <ul id="quick-start-grid" className="m-0 grid list-none grid-cols-2 gap-2 p-0">
          {(showAllQuickStarts ? quickCards : quickCards.slice(0, 8)).map(card => <li key={card.id}>
            <button type="button" onClick={card.onSelect} disabled={card.disabled} aria-label={card.ariaLabel}
              className="flex h-full min-h-20 w-full items-center justify-between gap-2 bg-surface p-3 text-left transition-colors enabled:hover:bg-soft disabled:opacity-50">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold leading-tight">{card.title}</span>
                <span className="mt-1 block text-[11px] leading-snug text-muted">{card.subtitle}</span>
                <span className="mt-0.5 block whitespace-nowrap text-[11px] leading-snug tabular-nums text-muted">{card.detail}</span>
              </span>
              <span className="grid size-8 shrink-0 place-items-center bg-action text-on-bright"><Play size={15} fill="currentColor" aria-hidden="true" /></span>
            </button>
          </li>)}
        </ul>
      </section>

      {warmupOpen && <WarmupGuide exercises={exercises} onClose={() => setWarmupOpen(false)}
        onStart={routine => { setWarmupOpen(false); onQuickStart(routine); }} />}
      <Dialog open={Boolean(routineToRemove)} popup title="Remove routine"
        onOpenChange={open => { if (!open && !removing) setRoutineToRemove(null); }}
        className="!w-[min(400px,calc(100vw-24px))] !rounded-2xl" contentClassName="!mt-4">
        <div className="grid gap-4">
          <div className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-canvas p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Trash2 size={18} aria-hidden="true" /></span>
            <span className="min-w-0 break-words text-sm font-semibold leading-snug">{routineToRemove?.title}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Remove this routine from your saved list? Your scheduled sessions will stay.
          </p>
          {removeError && <p className="text-sm text-red-400" role="alert">{removeError}</p>}
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" className="min-w-0 flex-1" disabled={Boolean(removing)}
              onClick={() => setRoutineToRemove(null)}>Cancel</Button>
            <Button type="button" className="min-w-0 flex-1" disabled={Boolean(removing)}
              onClick={() => { if (routineToRemove) void removeRoutine(routineToRemove); }}>
              {removing ? "Removing…" : "Remove"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
