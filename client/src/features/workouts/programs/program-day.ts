import type { WorkoutTemplate } from "../routines/SavedWorkouts";
import type { ExerciseOption } from "../WorkoutForm";
import type { Workout } from "../WorkoutsPage";
import type { ApiClient } from "../../../lib/api";
import type { ProgramDay, WorkoutProgram } from "./workout-programs";

export type TrainingDay = Omit<WorkoutTemplate, "id">;

const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
export const swapId = (programId: string, day: number, index: number, original: string) =>
  `${programId}:${day}:${index}:${key(original)}`;

// Program names that differ from the movement library. Avoid fuzzy matches
// between exercises with different equipment, grips or body positions.
const programNames = new Map(Object.entries({
  "Back Extension": "45-Degree Back Extension",
  "Box Jump": "Box Jumps",
  "Cable Fly": "Cable Chest Fly",
  "Cable Face Pull": "Face Pull",
  "Chest-Supported Machine Row": "Machine Row",
  "Diamond Push-Up": "Diamond Push-ups",
  "Dumbbell Clean and Jerk": "Single-Arm Dumbbell Clean and Jerk",
  "Explosive Push-Up": "Plyometric Push-ups",
  "Farmer’s Carry": "Farmer's Walk",
  "Fast Box Squat": "Speed Box Squat",
  "EZ-Bar Preacher Curl": "Preacher Curl",
  "Hanging Knee Raise": "Hanging Knee Raises",
  "Kettlebell Goblet Squat": "Goblet Squat",
  "Kettlebell Swing": "Kettlebell Swings",
  "Lying Hamstring Curl": "Lying Leg Curl",
  "Medicine Ball Overhead Slam": "Overhead Slam",
  "Neutral-Grip Chin-Up": "Neutral-Grip Pull-ups",
  "Overhead Rope Triceps Extension": "Overhead Cable Triceps Extension",
  "Reverse Pec-Deck Fly": "Reverse Pec Deck",
  "Rope Cable Hammer Curl": "Rope Hammer Curl",
  "Reverse Lunge": "Reverse Lunges",
  "Seated Hamstring Curl": "Seated Leg Curl",
  "Rotational Medicine Ball Toss": "Medicine Ball Rotational Throw",
  "Standing EZ-Bar Curl": "EZ Bar Curl",
  "Triceps Dip": "Parallel Bar Triceps Dips",
  "Walking Dumbbell Lunge": "Walking Lunges",
  "Wide-Grip Lat Pulldown": "Lat Pulldown - Overhand Grip",
}).map(([name, target]) => [key(name), key(target)]));

// These plans prescribe a movement family. Show the specific variant users
// will actually start, and retain the original name for existing swap keys.
const defaultVariants = new Map(Object.entries({
  "Biceps Curl": "Dumbbell Bicep Curl",
  "Cable Triceps Pushdown": "Straight Bar Triceps Pushdown",
  "Chest-Supported Row": "Chest-Supported Dumbbell Row",
  "Dumbbell Press": "Incline Dumbbell Press",
  "Leg Curl": "Seated Leg Curl",
  "Leg Raise": "Lying Leg Raises",
  "Overhead Triceps Extension": "Overhead Cable Triceps Extension",
  "Rear Delt Row": "Incline Bench Rear Delt Row",
  "Shoulder Press": "Seated Dumbbell Shoulder Press",
}));
const variantPrograms = new Set(["hypertrophy-matrix-ppl", "hypertrophy-matrix-ppl-ul", "strength", "powerlifting", "pullpush"]);

// A tempo cue or a paired drill should keep its own name and tracking ID.
// These clips illustrate the component movements only.
const movementExamples = new Map(Object.entries({
  "Box Squat + Medicine Ball Slam": ["Box Squat", "Overhead Slam"],
  "Box Jump + Medicine Ball Chest Pass": ["Box Jumps", "Medicine Ball Chest Pass"],
  "Fast Row + Explosive Push-Up": ["Barbell Bent-Over Row", "Plyometric Push-ups"],
  "Kettlebell Clean and Press": ["One-Arm Kettlebell Clean", "Single-Arm Kettlebell Press"],
  "Fast Barbell Row": ["Barbell Bent-Over Row"],
  "Eccentric Leg Curl": ["Single-Leg Seated Curl"],
  "Explosive Pull-Up": ["Pull-ups"],
  "Nordic Eccentric Curl": ["Nordic Hamstring Curl"],
  "Upper-Back Row": ["Plate-Loaded High Row"],
}));

export function programExamples(name: string) {
  return movementExamples.get(name) ?? [];
}

export function programCatalog(exercises: ExerciseOption[]) {
  const byId = new Map(exercises.map(exercise => [exercise.id, exercise]));
  const byName = new Map<string, ExerciseOption>();
  // Prefer a guided movement over a custom copy created by an older program.
  for (const exercise of exercises) {
    for (const name of [exercise.name, exercise.displayName, ...(exercise.aliases ?? [])]) {
      if (!name) continue;
      const current = byName.get(key(name));
      if (!current || (exercise.guide && !current.guide) ||
        (Boolean(exercise.guide) === Boolean(current.guide) && exercise.name === name && current.name !== name)) {
        byName.set(key(name), exercise);
      }
    }
  }
  function find(name: string) {
    const exact = byName.get(key(name));
    if (exact?.guide) return exact;
    const alias = programNames.get(key(name));
    return (alias && byName.get(alias)) || exact;
  }
  function original(programId: string, name: string) {
    const variant = variantPrograms.has(programId) && defaultVariants.get(name);
    return (variant && find(variant)) || find(name);
  }
  return { byId, find, original };
}

export function resolveDay(program: WorkoutProgram, day: ProgramDay, catalog: ReturnType<typeof programCatalog>, swaps: Record<string, string>) {
  const gym = (program.activityType ?? "GYM") === "GYM";
  return day.exercises.map((item, index) => {
    const id = swapId(program.id, day.day, index, item.name);
    const replacement = gym && !item.unit ? catalog.byId.get(swaps[id]) : undefined;
    const exercise = gym ? replacement ?? catalog.original(program.id, item.name) : undefined;
    return { ...item, exercise, name: exercise?.name ?? item.name, swapped: Boolean(replacement), id };
  });
}

const firstTarget = (range: string) => Number(range.split(/[–-]/)[0]) || 1;

export async function buildTrainingDay(api: ApiClient, program: WorkoutProgram, day: ProgramDay,
  items: ReturnType<typeof resolveDay>, created: Map<string, ExerciseOption>): Promise<TrainingDay> {
  const activityType = program.activityType ?? "GYM";
  const exercises: TrainingDay["exercises"] = [];
  const instructions: string[] = [];
  for (const item of items) {
    const target = `${item.sets} × ${item.reps} ${item.unit ?? "reps"}`;
    if (activityType !== "GYM" || item.unit === "m" || item.unit === "rounds") {
      instructions.push(`${item.name}: ${target}, ${item.rest}s rest. ${item.note ?? ""}`.trim());
      continue;
    }
    let exercise = item.exercise ?? created.get(key(item.name));
    if (!exercise) {
      const result = await api.request<{ data: ExerciseOption }>("/exercises", {
        method: "POST", body: JSON.stringify({ name: item.name }),
      });
      exercise = result.data;
      created.set(key(item.name), exercise);
    }
    const range = /[–-]/.test(item.sets) || !/^\d+$/.test(item.reps);
    const notes = [range && target, item.note].filter(Boolean).join(" · ").slice(0, 1000);
    exercises.push({
      exerciseId: exercise.id, sets: firstTarget(item.sets), reps: firstTarget(item.reps),
      measurementType: item.unit === "sec" ? "TIME" : "REPS", weight: null, restSeconds: item.rest,
      isBodyweight: !/weighted/i.test(exercise.name) && Boolean(exercise.guide?.equipment.some(value => /body\s*only|bodyweight/i.test(value))),
      isCompleted: false, ...(notes && { notes }),
    });
  }
  if (!exercises.length && activityType === "GYM") throw new Error(`No fixed exercises in ${day.title}. Create a custom day in My programs.`);
  const comments = [day.note, ...instructions, ...program.rules].filter(Boolean).join("\n").slice(0, 2000);
  return { title: day.title, activityType, comments, exercises };
}

export function scheduledSession(routine: WorkoutTemplate, catalog: ExerciseOption[]): Workout {
  return {
    id: routine.id,
    title: routine.title,
    activityType: routine.activityType ?? "GYM",
    comments: routine.comments,
    status: "PENDING",
    scheduledAt: new Date().toISOString(),
    workoutExercises: routine.exercises.map((item, index) => ({
      ...item,
      id: String(index),
      exerciseName: catalog.find(option => option.id === item.exerciseId)?.name ?? "Unavailable exercise",
    })),
  };
}
