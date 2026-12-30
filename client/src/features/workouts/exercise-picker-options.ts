import { exerciseDisplayName, indexExercises } from "../exercises/exercise-search";
import type { ExerciseOption } from "./WorkoutForm";

export const exerciseSorts = [
  { id: "relevance", label: "Best match" },
  { id: "common", label: "Most common" },
  { id: "personal", label: "My most used" },
  { id: "recent", label: "Recent picks" },
  { id: "name-asc", label: "Name A–Z" },
  { id: "name-desc", label: "Name Z–A" },
] as const;

export type ExerciseSort = (typeof exerciseSorts)[number]["id"];
export const muscleGroupNames = ["Chest", "Back", "Shoulders", "Legs", "Arms", "Core"] as const;
type MuscleGroup = (typeof muscleGroupNames)[number];
type Difficulty = NonNullable<ExerciseOption["guide"]>["difficulty"];

export type ExerciseFilters = {
  group: MuscleGroup | "";
  equipment: string[];
  muscles: string[];
  difficulty: Difficulty | "";
};

export const emptyExerciseFilters: ExerciseFilters = { group: "", equipment: [], muscles: [], difficulty: "" };
export const muscleGroupLabel = (group: string) => group === "Back" ? "Back muscles" : group;

const categoryGroups: Record<MuscleGroup, string[]> = {
  Chest: ["CHEST"],
  Back: ["BACK"],
  Shoulders: ["SHOULDER"],
  Legs: ["LEG", "GLUTES"],
  Arms: ["BICEPS", "TRICEPS", "BICEPS_TRICEPS", "FOREARMS"],
  Core: ["ABS"],
};

// Put standard gym movements ahead of less common variations.
const commonExercisePatterns = [
  /^(?:barbell )?bench press(?: (?:barbell|medium grip))?$/,
  /^(?:lat pulldown|lat pull down)(?: overhand grip)?$/,
  /^(?:barbell )?(?:back squat|full squat)$/,
  /^(?:barbell )?deadlift$/,
  /^leg press$/,
  /^seated cable row$/,
  /^(?:barbell bent over row|bent over barbell row|single arm dumbbell row)$/,
  /^incline dumbbell (?:bench )?press$/,
  /^flat dumbbell (?:bench )?press$/,
  /^(?:machine chest press|chest press machine)$/,
  /^(?:seated )?dumbbell shoulder press$/,
  /^(?:dumbbell )?lateral raise$/,
  /^(?:dumbbell |barbell )?bicep(?:s)? curl$/,
  /^hammer curl$/,
  /^(?:barbell )?skull crushers?$/,
  /^ez bar skull crushers?$/,
  /^(?:overhead cable triceps extension|cable overhead triceps extension)$/,
  /^(?:cable rope overhead triceps extension|triceps overhead extension with rope)$/,
  /^(?:cable |straight bar |rope )?tricep(?:s)? pushdown$/,
  /^leg extension$/,
  /^(?:seated|lying) leg curl$/,
  /^(?:barbell )?hip thrust$/,
  /^(?:standing|seated) calf raise$/,
  /^(?:forearm )?plank$/,
  /^push ups?$/,
];

const commonExerciseRank = (exercise: ExerciseOption) => {
  const names = [exercise.name, exerciseDisplayName(exercise), ...(exercise.aliases ?? [])]
    .map(name => name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  const index = commonExercisePatterns.findIndex(pattern => names.some(name => pattern.test(name)));
  return index === -1 ? commonExercisePatterns.length : index;
};

const muscleLabels: Record<string, string> = {
  abdominal: "Abdominals",
  abdominals: "Abdominals",
  abs: "Abdominals",
  "rectus abdominis": "Abdominals",
  bicep: "Biceps",
  biceps: "Biceps",
  calf: "Calves",
  calves: "Calves",
  forearm: "Forearms",
  forearms: "Forearms",
  glute: "Glutes",
  glutes: "Glutes",
  hamstring: "Hamstrings",
  hamstrings: "Hamstrings",
  "front deltoid": "Front deltoids",
  "front deltoids": "Front deltoids",
  "hip abductor": "Hip abductors",
  "hip abductors": "Hip abductors",
  "hip adductor": "Hip adductors",
  "hip adductors": "Hip adductors",
};

const muscleLabel = (value: string) => {
  const normalized = value.trim().replace(/\s+/g, " ").toLowerCase();
  return muscleLabels[normalized] ?? value.trim().replace(/\s+/g, " ");
};

const muscleRegions = [
  { group: "Chest", label: "Upper chest (clavicular pectoralis major)", metadata: /upper chest|clavicular/, chestVariation: /incline|low[- ]to[- ]high/ },
  { group: "Chest", label: "Mid chest (sternal pectoralis major)", metadata: /mid(?:dle)? chest|sternal pectoralis/, chestVariation: /^(?!.*(?:incline|decline)).*(?:flat (?:bench |dumbbell |barbell )*(?:press|fly)|barbell bench press|bench press.*medium grip)/ },
  { group: "Chest", label: "Lower chest (costal pectoralis major)", metadata: /lower chest|costal pectoralis/, chestVariation: /decline|high[- ]to[- ]low|chest dips/ },
  { group: "Back", label: "Upper back (trapezius and rhomboids)", metadata: /upper back|middle back|trapezius|rhomboid|^traps$/ },
  { group: "Back", label: "Lower back (erector spinae)", metadata: /lower back|erector spinae|spinal erector/ },
  { group: "Back", label: "Lats (latissimus dorsi)", metadata: /latissimus dorsi|^lats$/ },
  { group: "Arms", label: "Biceps short head (biceps brachii)", metadata: /bicep.*short head|short head.*bicep/ },
  { group: "Arms", label: "Biceps long head (biceps brachii)", metadata: /bicep.*long head|long head.*bicep/ },
  { group: "Shoulders", label: "Front shoulder (anterior deltoid)", metadata: /front deltoid|anterior deltoid/ },
  { group: "Shoulders", label: "Side shoulder (lateral deltoid)", metadata: /side deltoid|lateral deltoid|middle deltoid/ },
  { group: "Shoulders", label: "Rear shoulder (posterior deltoid)", metadata: /rear delt|posterior deltoid/ },
  { group: "Legs", label: "Front thigh (quadriceps)", metadata: /quadriceps|^quads$/ },
  { group: "Legs", label: "Back thigh (hamstrings)", metadata: /hamstring|biceps femoris|semitendinosus|semimembranosus/ },
  { group: "Core", label: "Side abs (obliques)", metadata: /oblique/ },
];

const muscleGroups = [
  { name: "Chest", pattern: /pectoral|chest|serratus/i },
  { name: "Back", pattern: /back|trapezius|traps|rhomboid|latissimus|^lats$|erector|levator scapula/i },
  { name: "Arms", pattern: /bicep(?!s femoris)|tricep|brachial|forearm|wrist|finger|thumb/i },
  { name: "Shoulders", pattern: /shoulder|deltoid|rotator cuff|supraspinatus|infraspinatus|subscapularis|teres/i },
  { name: "Legs", pattern: /leg|thigh|quad|hamstring|biceps femoris|glut|calf|calves|hip|adductor|abductor|tibialis|foot|toe|soleus|gastrocnemius/i },
  { name: "Core", pattern: /core|abdomin|oblique|lumborum|^abs$/i },
];

const exerciseMuscleFilters = (exercise: ExerciseOption) => {
  const primary = (exercise.guide?.primaryMuscles ?? []).map(muscleLabel);
  const muscles = [...primary, ...(exercise.guide?.secondaryMuscles ?? []).map(muscleLabel)];
  const names = [exercise.name, ...(exercise.aliases ?? [])].map(name => name.toLowerCase());
  const regions = muscleRegions.filter(region =>
    muscles.some(muscle => region.metadata.test(muscle.toLowerCase())) ||
    (exercise.category === "CHEST" && names.some(name =>
      region.chestVariation?.test(name),
    )),
  );
  return { muscles, regions: regions.map(region => region.label) };
};

const equipmentAliases: Record<string, string> = {
  barbell: "Barbell",
  barbells: "Barbell",
  dumbbell: "Dumbbell",
  dumbbells: "Dumbbell",
  kettlebell: "Kettlebell",
  kettlebells: "Kettlebell",
  cable: "Cable machine",
  "cable machine": "Cable machine",
  cables: "Cable machine",
  "cable machines": "Cable machine",
  machine: "Machine",
  machines: "Machine",
  "body only": "Bodyweight",
  "body weight": "Bodyweight",
  bodyweight: "Bodyweight",
};

const equipmentLabel = (value: string) => {
  const label = value.trim().replace(/\s+/g, " ");
  return equipmentAliases[label.toLowerCase()] ?? label;
};

const filterKey = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

export const exerciseEquipment = (exercise: ExerciseOption) => {
  const equipment = (exercise.guide?.equipment ?? []).map(equipmentLabel).filter(Boolean);
  return [...new Set(equipment)];
};

export function buildPickerIndex(exercises: ExerciseOption[], collator: Intl.Collator) {
  const equipmentOptions = new Map<string, string>();
  const muscleOptions = new Map<string, string>();
  const difficulties = new Set<Difficulty>();
  const filters = new Map(exercises.map(exercise => {
    const { muscles, regions } = exerciseMuscleFilters(exercise);
    const equipment = exerciseEquipment(exercise);
    if (equipment.some(item => /\bmachine\b/i.test(item)) && !equipment.includes("Machine")) equipment.push("Machine");
    equipment.forEach(label => equipmentOptions.set(filterKey(label), label));
    [...muscles, ...regions].forEach(label => muscleOptions.set(filterKey(label), label));
    if (exercise.guide?.difficulty) difficulties.add(exercise.guide.difficulty);
    return [exercise, {
      related: [...muscles, ...regions, ...equipment, exercise.category ?? ""],
      muscleKeys: new Set([...muscles, ...regions].map(filterKey)),
      equipmentKeys: new Set(equipment.map(filterKey)),
    }];
  }));
  const index = indexExercises(exercises, exercise => filters.get(exercise)!.related);
  const availableMuscles = [...muscleOptions.values()].sort(collator.compare);
  const musclesByGroup = new Map<string, string[]>();
  for (const label of availableMuscles) {
    const group = muscleRegions.find(region => region.label === label)?.group
      ?? muscleGroups.find(group => group.pattern.test(label))?.name ?? "Other muscles";
    const labels = musclesByGroup.get(group) ?? [];
    labels.push(label);
    musclesByGroup.set(group, labels);
  }
  const groupedMuscles = [...muscleGroupNames, "Other muscles"].flatMap(name => {
    const labels = musclesByGroup.get(name);
    return labels ? [{ name, labels }] : [];
  });

  const commonRanks = new Map(exercises.map(exercise => [exercise, commonExerciseRank(exercise)]));
  const alphaOrder = [...exercises].sort((a, b) =>
    collator.compare(exerciseDisplayName(a), exerciseDisplayName(b)) || a.id.localeCompare(b.id));
  const alphabeticalRanks = new Map(alphaOrder.map((exercise, rank) => [exercise, rank]));

  function matchesFilters({ group, equipment, muscles, difficulty }: ExerciseFilters) {
    const categories = group ? categoryGroups[group] : null;
    const equipmentKeys = equipment.map(filterKey);
    const muscleKeys = muscles.map(filterKey);
    return ({ exercise }: { exercise: ExerciseOption }) => {
      const indexed = filters.get(exercise)!;
      return (!categories || categories.includes(exercise.category ?? ""))
        && (!difficulty || exercise.guide?.difficulty === difficulty)
        && (!equipmentKeys.length || equipmentKeys.some(key => indexed.equipmentKeys.has(key)))
        && (!muscleKeys.length || muscleKeys.some(key => indexed.muscleKeys.has(key)));
    };
  }

  function compareResults(sort: ExerciseSort, recentRanks: Map<string, number>, usage: Map<string, number>) {
    return (a: ExerciseSearchResult, b: ExerciseSearchResult) => {
      const alphabetical = alphabeticalRanks.get(a.exercise)! - alphabeticalRanks.get(b.exercise)!;
      const relevance = b.score - a.score;
      const common = commonRanks.get(a.exercise)! - commonRanks.get(b.exercise)!;
      const recency = (recentRanks.get(a.exercise.id) ?? Infinity) - (recentRanks.get(b.exercise.id) ?? Infinity);
      switch (sort) {
        case "name-asc": return alphabetical;
        case "name-desc": return -alphabetical;
        case "relevance": return relevance || common || alphabetical;
        case "common": return common || relevance || alphabetical;
        case "recent": return recency || relevance || common || alphabetical;
        case "personal":
          return (usage.get(b.exercise.id) ?? 0) - (usage.get(a.exercise.id) ?? 0)
            || recency || relevance || common || alphabetical;
      }
    };
  }

  const equipmentLabels = [...equipmentOptions.values()].sort(collator.compare);
  const difficultyOptions = (["Beginner", "Intermediate", "Advanced"] as const)
    .filter(level => difficulties.has(level));

  return { ...index, matchesFilters, compareResults, availableMuscles, groupedMuscles, equipmentLabels, difficultyOptions };
}

export type ExerciseSearchResult = { exercise: ExerciseOption; score: number };
export type ExercisePickerIndex = ReturnType<typeof buildPickerIndex>;
