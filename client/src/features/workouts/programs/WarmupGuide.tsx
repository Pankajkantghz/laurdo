import { useMemo, useState } from "react";
import { Check, ChevronRight, Play } from "lucide-react";
import { Dialog } from "../../../components/ui/dialog";
import { Button } from "../../../components/ui/button";
import { SelectField } from "../../../components/common/Field";
import { ExerciseGif } from "../../exercises/ExerciseGif";
import { exerciseDisplayName } from "../../exercises/ExerciseGuide";
import { ExerciseDetailsDialog } from "../ExerciseDetailsDialog";
import { programCatalog } from "./program-day";
import type { ExerciseOption, WorkoutInput } from "../WorkoutForm";
import type { WorkoutTemplate } from "../routines/SavedWorkouts";

type Target = "full" | "upper" | "lower";
type Drill = { name: string; target: number; timed?: boolean; bodyweight?: boolean };
const upperDrills: Drill[] = [
  { name: "Arm Circles", target: 30, timed: true, bodyweight: true },
  { name: "Dynamic Chest Stretch", target: 30, timed: true, bodyweight: true },
  { name: "Resistance Band Pull-Apart", target: 12 },
  { name: "Resistance Band External Rotation", target: 12 },
  { name: "Face Pull", target: 12 },
];
const lowerDrills: Drill[] = [
  { name: "Bodyweight Walking Lunge", target: 12, bodyweight: true },
];
const optionalDrills: Record<Exclude<Target, "full">, Drill[]> = {
  upper: [{ name: "Forearm Wall Slide", target: 10, bodyweight: true }],
  lower: [
    { name: "Cossack Squats", target: 8, bodyweight: true },
    { name: "Standing Calf Raise", target: 10, bodyweight: true },
  ],
};
const targetLabels: Record<Target, string> = { full: "Full body", upper: "Upper body", lower: "Lower body" };

export function WarmupGuide({ exercises, onClose, onStart }: {
  exercises: ExerciseOption[];
  onClose: () => void;
  onStart: (routine: WorkoutTemplate) => void;
}) {
  const [target, setTarget] = useState<Target>("full");
  const [cardio, setCardio] = useState("Cycling");
  const [minutes, setMinutes] = useState("5");
  const [extras, setExtras] = useState<string[]>([]);
  const [detail, setDetail] = useState<ExerciseOption | null>(null);
  const catalog = useMemo(() => programCatalog(exercises), [exercises]);
  const suggestions = [
    ...(target !== "lower" ? optionalDrills.upper : []),
    ...(target !== "upper" ? optionalDrills.lower : []),
  ];
  const drills = [
    ...(target !== "lower" ? upperDrills : []),
    ...(target !== "upper" ? lowerDrills : []),
    ...suggestions.filter(item => extras.includes(item.name)),
  ];
  const cardioExercise = catalog.find(cardio);
  const resolved = drills.map(drill => ({ drill, exercise: catalog.find(drill.name) }));
  const ready = Boolean(cardioExercise) && resolved.every(item => item.exercise);
  const start = () => {
    if (!ready || !cardioExercise) return;
    const items: WorkoutInput["exercises"] = [{
      exerciseId: cardioExercise.id, sets: 1, reps: Number(minutes) * 60,
      measurementType: "TIME", weight: null, restSeconds: 0,
    }];
    for (const { drill, exercise } of resolved) {
      if (exercise) items.push({
        exerciseId: exercise.id, sets: 1, reps: drill.target,
        measurementType: drill.timed ? "TIME" : "REPS",
        weight: null, isBodyweight: drill.bodyweight ?? false, restSeconds: 15,
      });
    }
    onStart({ id: `warmup-${target}`, title: `${targetLabels[target]} warm-up`, activityType: "GYM", comments: "", exercises: items });
  };
  return <>
    <Dialog open onOpenChange={open => { if (!open) onClose(); }} title="Warm-up" compactMobileHeader
      className="!bg-canvas" contentClassName="!mt-4">
      <div className="grid gap-5">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-soft p-1" role="group" aria-label="Warm-up focus">
          {(Object.keys(targetLabels) as Target[]).map(value => <button key={value} type="button"
            aria-pressed={target === value} onClick={() => { setTarget(value); setExtras([]); }}
            className="min-h-11 rounded-lg px-1 text-xs font-semibold text-muted aria-pressed:bg-surface aria-pressed:text-accent">
            {targetLabels[value]}
          </button>)}
        </div>
        <section className="grid gap-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-xs text-accent">1</span>General warm-up<span className="ml-auto text-xs font-normal text-muted">5–10 min</span></h3>
          <p className="text-xs leading-relaxed text-muted">Start with moderate cardio until you break a light sweat.</p>
          <div className="grid grid-cols-2 gap-2">
            <SelectField label="Cardio" value={cardio} onChange={setCardio}
              options={[{ value: "Cycling", label: "Cycling" }, { value: "Walking", label: "Walking" }]} />
            <SelectField label="Duration" value={minutes} onChange={setMinutes}
              options={[{ value: "5", label: "5 minutes" }, { value: "10", label: "10 minutes" }]} />
          </div>
        </section>
        <section className="grid gap-3 border-t border-line pt-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-xs text-accent">2</span>Specific warm-up{target === "lower" && <span className="ml-auto text-xs font-normal text-muted">3–4 min</span>}</h3>
          <p className="text-xs leading-relaxed text-muted">
            {target === "upper" ? "Prepare your shoulders and upper back with arm circles, arm swings, and light band work."
              : "Use brief foam rolling, walking lunges, leg swings, and step-throughs to prepare your lower body."}
            {target === "full" && " Then prepare your shoulders with arm circles, arm swings, and light band work."}
          </p>
          <div className="divide-y divide-line">
            {resolved.map(({ drill, exercise }) => <button key={drill.name} type="button" disabled={!exercise}
              onClick={() => exercise && setDetail(exercise)} aria-label={`View ${drill.name}`}
              className="flex min-h-14 w-full items-center gap-2.5 py-2 text-left">
              <ExerciseGif name={exercise?.name ?? drill.name} compact still />
              <span className="min-w-0 flex-1 text-xs font-medium">{exercise ? exerciseDisplayName(exercise) : drill.name}</span>
              <span className="whitespace-nowrap text-xs tabular-nums text-muted">{drill.target} {drill.timed ? "sec" : "reps"}</span>
              <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />
            </button>)}
          </div>
          <details className="text-xs text-muted">
            <summary className="min-h-10 cursor-pointer py-2 font-medium">Optional mobility</summary>
            <div className="grid gap-1">
              {suggestions.map(drill => <label key={drill.name} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" className="size-4 accent-accent" checked={extras.includes(drill.name)}
                  onChange={event => setExtras(current => event.target.checked ? [...current, drill.name] : current.filter(name => name !== drill.name))} />
                {drill.name}
              </label>)}
              <p className="py-2 leading-relaxed">{target === "upper" ? "Optional thoracic and hip flexor rolling or overhead side bends." : "Optional squat-and-reach stretches and slow lowering on calf raises."}</p>
            </div>
          </details>
        </section>
        <section className="grid gap-2.5 border-t border-line pt-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><span className="grid size-7 place-items-center rounded-lg bg-accent-soft text-xs text-accent">3</span>Progressive loading</h3>
          <p className="text-xs leading-relaxed text-muted">Before your main compound lifts, build toward your working weight with gradually heavier warm-up sets and fewer reps.</p>
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted"><Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />Add your lift and choose its warm-up reps and weights in the workout editor.</p>
        </section>
        <div className="border-t border-line bg-canvas pt-3">
          {!ready && <p className="mb-2 text-xs text-muted">{exercises.length ? "Some movements are unavailable. Choose another focus or remove optional movements." : "Loading exercises…"}</p>}
          <Button type="button" className="w-full" disabled={!ready} onClick={start}><Play size={15} fill="currentColor" />Start warm-up</Button>
        </div>
      </div>
    </Dialog>
    <ExerciseDetailsDialog exercise={detail} onClose={() => setDetail(null)} />
  </>;
}
