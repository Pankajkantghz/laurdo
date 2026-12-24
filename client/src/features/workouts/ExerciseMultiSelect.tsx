import { ArrowLeft, Check, ChevronDown, Clock3, Dumbbell, Plus, Search, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import armsMuscleIcon from "../../assets/muscle-arms.svg";
import backMuscleIcon from "../../assets/muscle-back.svg";
import chestMuscleIcon from "../../assets/muscle-chest.svg";
import coreMuscleIcon from "../../assets/muscle-core.svg";
import legsMuscleIcon from "../../assets/muscle-legs.svg";
import shouldersMuscleIcon from "../../assets/muscle-shoulders.svg";
import { exerciseDisplayName, exercisePickerSearchScore } from "../../components/common/ExerciseGuide";
import { ExerciseGif } from "../../components/common/ExerciseGif";
import { formatTrainingCount } from "../../lib/format-count";
import { useLanguage } from "../../lib/language";
import { useApi } from "../../lib/api-context";
import { notify } from "../../lib/notifications";
import type { ExerciseOption } from "./WorkoutForm";
import { Dialog } from "../../components/ui/dialog";
import { ExerciseDetailsDialog } from "./ExerciseDetailsDialog";

const recentStorageKey = "laurdo:recent-workout-exercises";
const selectionStorageKey = (userId: string, action: string) => `laurdo:exercise-picker:${userId}:${window.location.pathname}:${action}`;
const readSelectedIds = (key: string): string[] => {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter((id): id is string => typeof id === "string"))].slice(0, 100) : [];
  } catch { return []; }
};

const sortOptions = [
  { id: "common", label: "Most common" },
  { id: "personal", label: "My most used" },
  { id: "recent", label: "Recently used" },
  { id: "name-asc", label: "A–Z" },
  { id: "name-desc", label: "Z–A" },
];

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

const getRecentIds = () => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(recentStorageKey) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, 24) : [];
  } catch {
    return [];
  }
};

const categories: { name: string; image: string }[] = [
  { name: "Chest", image: chestMuscleIcon },
  { name: "Back", image: backMuscleIcon },
  { name: "Shoulders", image: shouldersMuscleIcon },
  { name: "Legs", image: legsMuscleIcon },
  { name: "Arms", image: armsMuscleIcon },
  { name: "Core", image: coreMuscleIcon },
];

const MuscleCategoryIcon = ({ image, name }: { image: string; name: string }) => <img aria-hidden="true" src={image} alt="" className={`object-contain ${name === "Legs" ? "h-11 w-10" : "size-11"}`} />;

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
  { group: "Arms", label: "Biceps short head (biceps brachii)", metadata: /bicep.*short head|short head.*bicep/, primary: /^biceps(?: brachii)?$/ },
  { group: "Arms", label: "Biceps long head (biceps brachii)", metadata: /bicep.*long head|long head.*bicep/, primary: /^biceps(?: brachii)?$/ },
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
    primary.some(muscle => region.primary?.test(muscle.toLowerCase())) ||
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

const exerciseEquipmentFilters = (exercise: ExerciseOption) => {
  const equipment = (exercise.guide?.equipment ?? []).map(equipmentLabel);
  if (equipment.some(item => /\bmachine\b/i.test(item))) equipment.push("Machine");
  return equipment;
};

type ExerciseFilters = { equipment: string; muscle: string };

const matchesFilters = (
  exercise: ExerciseOption,
  targets: ReturnType<typeof exerciseMuscleFilters>,
  { equipment, muscle }: ExerciseFilters,
) => (!equipment || exerciseEquipmentFilters(exercise).some(item => filterKey(item) === filterKey(equipment)))
  && (!muscle || [...targets.muscles, ...targets.regions].some(item => filterKey(item) === filterKey(muscle)));

const categoryGroups: Record<string, string[]> = {
  Chest: ["CHEST"],
  Back: ["BACK"],
  Shoulders: ["SHOULDER"],
  Legs: ["LEG", "GLUTES"],
  Arms: ["BICEPS", "TRICEPS", "BICEPS_TRICEPS", "FOREARMS"],
  Core: ["ABS"],
};

const filterClass = "min-h-11 w-full appearance-none truncate rounded-lg border px-3 py-2 text-center text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent";

export const ExerciseMultiSelect = ({ exercises, onCancel, onCreate, actionLabel = "Create workout", selectionKey }: {
  exercises: ExerciseOption[];
  onCancel: () => void;
  onCreate: (selected: ExerciseOption[]) => void;
  actionLabel?: string;
  selectionKey?: string;
}) => {
  const { api, user } = useApi();
  const { t, locale } = useLanguage();
  const selectedStorageKey = selectionKey ?? selectionStorageKey(user?.id ?? "guest", actionLabel);
  const muscleAccordionId = useId();
  const browseRef = useRef<HTMLElement>(null);
  const browseScroll = useRef(0);
  const [query, setQuery] = useState("");
  const [equipment, setEquipment] = useState("");
  const [muscle, setMuscle] = useState("");
  const [draftFilters, setDraftFilters] = useState<ExerciseFilters>({ equipment: "", muscle: "" });
  const [musclePickerOpen, setMusclePickerOpen] = useState(false);
  const [muscleSearch, setMuscleSearch] = useState("");
  const [category, setCategory] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(() => readSelectedIds(selectedStorageKey));
  const [recentIds] = useState<string[]>(getRecentIds);
  const [usage, setUsage] = useState(() => new Map<string, number>());
  const [sort, setSort] = useState("common");
  const [shownCount, setShownCount] = useState(24);
  const [customCategory, setCustomCategory] = useState("AUTO");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailExercise, setDetailExercise] = useState<ExerciseOption | null>(null);

  useEffect(() => {
    try {
      if (selectedIds.length) window.sessionStorage.setItem(selectedStorageKey, JSON.stringify(selectedIds));
      else window.sessionStorage.removeItem(selectedStorageKey);
    } catch { /* Selection still works when storage is unavailable. */ }
  }, [selectedIds, selectedStorageKey]);
  const clearSelectionDraft = () => {
    try { window.sessionStorage.removeItem(selectedStorageKey); } catch { /* Storage is optional. */ }
  };

  useEffect(() => {
    const controller = new AbortController();
    api.request<{ data: { exerciseId: string; count: number }[] }>("/workouts/exercise-usage", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setUsage(new Map(data.map(row => [row.exerciseId, row.count])));
      })
      .catch(() => {
        if (!controller.signal.aborted) setUsage(new Map());
      });
    return () => controller.abort();
  }, [api]);

  useLayoutEffect(() => {
    if (!detailExercise && browseRef.current) browseRef.current.scrollTop = browseScroll.current;
  }, [detailExercise]);

  const exactQuery = query.trim().toLowerCase();
  const exactMatch = Boolean(exactQuery) && exercises.some(exercise => [exercise.name, exerciseDisplayName(exercise), ...(exercise.aliases ?? [])].some(name => name.trim().toLowerCase() === exactQuery));
  const equipmentOptions = useMemo(() => [...new Map(exercises.flatMap(exerciseEquipmentFilters).map(item => [filterKey(item), item])).values()].sort((a, b) => a.localeCompare(b)), [exercises]);
  const muscleFilters = useMemo(() => new Map(exercises.map(exercise => [exercise.id, exerciseMuscleFilters(exercise)])), [exercises]);
  const muscleOptions = useMemo(() => [...new Map(
    [...muscleFilters.values()].flatMap(({ muscles }) => muscles.map(item => [filterKey(item), item] as const)),
  ).values()].sort((a, b) => a.localeCompare(b)), [muscleFilters]);
  const groupedMuscles = muscleGroups.map(({ name }) => ({
    name,
    labels: [...new Set([
      ...muscleRegions.filter(region => region.group === name).map(region => region.label),
      ...muscleOptions.filter(label => muscleGroups.find(group => group.pattern.test(label))?.name === name),
    ])],
  }));
  const otherMuscles = muscleOptions.filter(label => !muscleGroups.some(group => group.pattern.test(label)));
  if (otherMuscles.length) groupedMuscles.push({ name: "Other muscles", labels: otherMuscles });
  const muscleSearchTerm = muscleSearch.trim().toLowerCase();
  const matchingMuscles = muscleSearchTerm
    ? [...new Set(groupedMuscles.flatMap(group => group.labels))]
      .filter(label => muscleSearchTerm.split(/\s+/).every(word => label.toLowerCase().includes(word)))
    : [];
  const openFilters = () => {
    setDraftFilters({ equipment, muscle });
    setMuscleSearch("");
    setMusclePickerOpen(true);
  };
  const applyFilters = () => {
    setEquipment(draftFilters.equipment);
    setMuscle(draftFilters.muscle);
    setShownCount(24);
    setMusclePickerOpen(false);
  };
  const clearPanelFilters = () => {
    setDraftFilters({ equipment: "", muscle: "" });
    setEquipment("");
    setMuscle("");
    setCategory("");
    setMuscleSearch("");
    setShownCount(24);
  };
  const chooseMuscle = (value: string) => setDraftFilters(current => ({ ...current, muscle: value }));
  const renderMuscleOption = (label: string) => (
    <li key={label}>
      <button type="button" aria-pressed={draftFilters.muscle === label} onClick={() => chooseMuscle(label)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm leading-snug hover:bg-soft aria-pressed:bg-accent-soft aria-pressed:text-accent">
        <span className="min-w-0 wrap-anywhere">{label}</span>
        {draftFilters.muscle === label && <Check size={16} className="shrink-0" aria-hidden="true" />}
      </button>
    </li>
  );
  const searchMatches = useMemo(() => {
    return exercises.flatMap(exercise => {
      const targets = muscleFilters.get(exercise.id) ?? { muscles: [], regions: [] };
      if (category && !categoryGroups[category]?.includes(exercise.category ?? "")) return [];
      const score = exercisePickerSearchScore(exercise, query, [...targets.muscles, ...targets.regions, ...exerciseEquipmentFilters(exercise), exercise.category ?? ""]);
      return score ? [{ exercise, targets, score }] : [];
    });
  }, [category, exercises, muscleFilters, query]);

  const draftMatchCount = useMemo(
    () => searchMatches.filter(({ exercise, targets }) => matchesFilters(exercise, targets, draftFilters)).length,
    [searchMatches, draftFilters],
  );
  const filtered = useMemo(() => {
    const commonRanks = new Map(exercises.map(exercise => [exercise.id, commonExerciseRank(exercise)]));
    const recentRanks = new Map(recentIds.map((id, index) => [id, index]));
    return searchMatches
      .filter(({ exercise, targets }) => matchesFilters(exercise, targets, { equipment, muscle }))
      .sort(({ exercise: a, score: scoreA }, { exercise: b, score: scoreB }) => {
        const alphabetical = exerciseDisplayName(a).localeCompare(exerciseDisplayName(b)) || a.id.localeCompare(b.id);
        const recency = (recentRanks.get(a.id) ?? Infinity) - (recentRanks.get(b.id) ?? Infinity);
        if (sort === "common") return scoreB - scoreA || (commonRanks.get(a.id) ?? 0) - (commonRanks.get(b.id) ?? 0) || alphabetical;
        if (sort === "personal") return (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || alphabetical;
        if (sort === "recent") return recency || alphabetical;
        return sort === "name-desc" ? -alphabetical : alphabetical;
      }).map(({ exercise }) => exercise);
  }, [equipment, exercises, muscle, recentIds, searchMatches, sort, usage]);
  const recent = recentIds.map(id => exercises.find(exercise => exercise.id === id)).filter((exercise): exercise is ExerciseOption => Boolean(exercise));
  const hasAppliedFilters = Boolean(equipment || muscle || category);
  const hasFilters = Boolean(query.trim() || hasAppliedFilters);
  const resetFilters = () => {
    setEquipment("");
    setMuscle("");
    setCategory("");
    setShownCount(24);
    setError(null);
  };

  const toggleExercise = (id: string) => setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const recordRecent = (selected: ExerciseOption[]) => {
    const ids = selected.map(exercise => exercise.id);
    const updatedRecent = [...ids, ...recentIds.filter(id => !ids.includes(id))].slice(0, 24);
    try { window.localStorage.setItem(recentStorageKey, JSON.stringify(updatedRecent)); } catch { /* Recents are optional. */ }
  };
  const persistAndCreate = (nextExercises = exercises) => {
    const selected = selectedIds.map(id => nextExercises.find(exercise => exercise.id === id)).filter((exercise): exercise is ExerciseOption => Boolean(exercise));
    if (!selected.length || creating) return;
    recordRecent(selected);
    clearSelectionDraft();
    onCreate(selected);
  };
  const createCustom = async () => {
    setCreating(true);
    setError(null);
    try {
      const result = await api.request<{ data: ExerciseOption }>("/exercises", {
        method: "POST",
        body: JSON.stringify({ name: query.trim(), ...(customCategory === "AUTO" ? {} : { category: customCategory }) }),
      });
      recordRecent([result.data]);
      clearSelectionDraft();
      onCreate([result.data]);
      notify.success("Custom exercise added to your workout.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add custom exercise");
    } finally {
      setCreating(false);
    }
  };

  const openDetails = (exercise: ExerciseOption) => {
    browseScroll.current = browseRef.current?.scrollTop ?? 0;
    setDetailExercise(exercise);
  };
  const renderExerciseRow = (exercise: ExerciseOption) => {
    const selected = selectedIds.includes(exercise.id);
    const muscles = [...new Set([...(exercise.guide?.primaryMuscles ?? []), ...(exercise.guide?.secondaryMuscles ?? [])])].slice(0, 2);
    const equipmentLabel = exercise.guide?.equipment.slice(0, 1).join("") || exercise.category || "Exercise";
    return <li key={exercise.id} className={`flex min-h-[72px] items-center gap-3 border-b border-line/70 px-1 py-2.5 transition-colors last:border-b-0 ${selected ? "bg-accent-soft" : "hover:bg-surface"}`}>
      <button type="button" onClick={() => openDetails(exercise)} className="grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface focus-visible:outline-2 focus-visible:outline-accent" aria-label={`View ${exerciseDisplayName(exercise)} movement and instructions`}><ExerciseGif name={exercise.name} animationUrl={exercise.guide?.animationUrl} compact still /></button>
      <button type="button" onClick={() => openDetails(exercise)} className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-2 focus-visible:outline-accent"><strong className="block break-words text-sm font-semibold leading-snug text-ink">{exerciseDisplayName(exercise)}</strong><span className="mt-1 block truncate text-[11px] text-muted">{muscles.join(" · ") || exercise.category || "Exercise"}{equipmentLabel ? ` · ${equipmentLabel}` : ""}</span></button>
      <button type="button" onClick={() => toggleExercise(exercise.id)} aria-label={`${selected ? "Remove" : "Add"} ${exerciseDisplayName(exercise)}`} aria-pressed={selected} className={`grid size-11 shrink-0 place-items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${selected ? "bg-accent text-white" : "bg-accent-soft text-accent hover:bg-soft"}`}>{selected ? <Check size={18} /> : <Plus size={19} />}</button>
    </li>;
  };

  return <><div className="fixed inset-0 z-[75] flex min-h-dvh flex-col overflow-hidden bg-canvas text-ink">
      <main ref={browseRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <header className="mx-auto max-w-xl px-4 pt-[max(6px,env(safe-area-inset-top))]">
          <button type="button" onClick={() => { clearSelectionDraft(); onCancel(); }} aria-label={t("Back")}
            className="-ml-2 grid size-11 place-items-center rounded-lg text-ink focus-visible:outline-2 focus-visible:outline-accent">
            <ArrowLeft size={21} aria-hidden="true" />
          </button>
        </header>
        <div className="px-4 pt-2 pb-1">
          <div className="mx-auto max-w-xl">
            <label className="relative block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={18} />
              <span className="sr-only">{t("Search exercises")}</span>
              <input className="h-12 w-full appearance-none [&::-webkit-search-cancel-button]:hidden rounded-xl border border-line bg-soft pl-10 pr-12 text-base text-ink outline-none placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent" type="search" placeholder={t("Search exercises")} value={query} onChange={event => { setQuery(event.target.value); setShownCount(24); setError(null); }} />
              {query && <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted" onClick={() => { setQuery(""); setShownCount(24); setError(null); }} aria-label="Clear search"><X size={17} /></button>}
            </label>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <button type="button" aria-haspopup="dialog" aria-expanded={musclePickerOpen}
                onClick={openFilters}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-accent ${hasAppliedFilters ? "border-accent/50 bg-accent-soft text-accent" : "border-transparent bg-soft text-ink"}`}>
                {t("Filter")}
                {hasAppliedFilters && <span className="sr-only">Active</span>}
              </button>
              <select aria-label="Sort exercises" className={`${filterClass} border-transparent bg-soft text-ink`}
                value={sort} onChange={event => { setSort(event.target.value); setShownCount(24); }}>
                {sortOptions.map(option => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-xl px-4 pb-5">
          {!query.trim() && <section className="pt-4">
            <h3 className="mb-2.5 text-sm font-semibold">{t("Browse by muscle group")}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {categories.map(({ name, image }) => <button key={name} type="button" aria-pressed={category === name}
                onClick={() => { setCategory(current => current === name ? "" : name); setShownCount(24); }}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-colors ${category === name ? "border-accent bg-accent/15 text-accent" : "border-line bg-soft hover:border-accent/50"}`}>
                <MuscleCategoryIcon name={name} image={image} />
                <span className="text-xs font-semibold">{t(name === "Back" ? "Back muscles" : name)}</span>
              </button>)}
            </div>
          </section>}

          {!hasFilters && recent.length > 0 && <section className="mt-5" aria-labelledby="recent-exercise-heading">
            <h3 id="recent-exercise-heading" className="mb-2.5 flex items-center gap-2 text-sm font-semibold">
              <Clock3 size={16} className="text-accent" aria-hidden="true" />{t("Recently used")}
            </h3>
            <ul className="m-0 grid list-none snap-x snap-mandatory auto-cols-[calc((100%_-_1rem)/3)] grid-flow-col gap-2 overflow-x-auto px-px pt-px pb-2 sm:auto-cols-[calc((100%_-_2rem)/5)]">
              {recent.slice(0, 8).map(exercise => {
                const selected = selectedIds.includes(exercise.id);
                return <li key={exercise.id} className="min-w-0 snap-start">
                  <button type="button" onClick={() => openDetails(exercise)}
                    aria-label={`${exerciseDisplayName(exercise)}${selected ? " (selected)" : ""}`}
                    className={`group relative flex h-full w-full flex-col overflow-hidden rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${selected ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-accent/50"}`}>
                    <div className="grid aspect-[4/3] w-full place-items-center overflow-hidden bg-soft [&_picture]:h-full [&_picture]:w-full [&_picture]:rounded-none [&_img]:h-full [&_img]:w-full">
                      <ExerciseGif name={exercise.name} animationUrl={exercise.guide?.animationUrl} still />
                    </div>
                    {selected && <span aria-hidden="true" className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-accent text-white">
                      <Check size={13} />
                    </span>}
                    <span className="m-2 line-clamp-2 h-8 break-words text-xs font-medium leading-4 text-ink">{exerciseDisplayName(exercise)}</span>
                  </button>
                </li>;
              })}
            </ul>
          </section>}

          <section className="mt-5">
            <div className="mb-2.5 flex min-h-10 items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold">{category || (hasFilters ? "Search results" : t("All exercises"))}</h3>
                <p aria-live="polite" className="text-xs text-muted">{formatTrainingCount(locale, filtered.length, "exercise")}</p>
              </div>
              {hasAppliedFilters && <button type="button" className="min-h-11 shrink-0 rounded-xl px-2.5 text-xs font-semibold text-accent hover:bg-accent/10" onClick={resetFilters}>{t("Clear filters")}</button>}
            </div>
          {filtered.length ? <div><ul aria-label={t("Matching exercises")} className="m-0 list-none border-t border-line/70 p-0">{filtered.slice(0, shownCount).map(renderExerciseRow)}</ul>{filtered.length > shownCount && <div className="border-t border-line/70 pt-2 text-center"><p className="text-[11px] text-muted">{Math.min(shownCount, filtered.length).toLocaleString(locale)} / {filtered.length.toLocaleString(locale)}</p><button type="button" className="min-h-11 w-full text-xs font-semibold text-accent" onClick={() => setShownCount(value => value + 24)}>{t("Show more exercises")}</button></div>}</div> : <div className="rounded-2xl border border-line bg-soft p-5 text-center text-sm text-muted"><Dumbbell className="mx-auto mb-2 text-accent" size={20} />{t("No matching exercises. Try another search or category.")}</div>}
        </section>

        {query.trim() && !exactMatch && <section className="mt-4 rounded-2xl border border-accent/35 bg-accent/[.04] p-3.5"><label className="mb-2 block text-xs font-semibold" htmlFor="custom-exercise-category">Add “{query.trim()}” as a custom exercise</label><div className="flex gap-2"><select id="custom-exercise-category" className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs" value={customCategory} disabled={creating} onChange={event => setCustomCategory(event.target.value)}>{[{ value: "AUTO", label: "Auto muscle group" }, { value: "CHEST", label: "Chest" }, { value: "SHOULDER", label: "Shoulders" }, { value: "BACK", label: "Back" }, { value: "LEG", label: "Legs" }, { value: "BICEPS", label: "Biceps" }, { value: "TRICEPS", label: "Triceps" }, { value: "GLUTES", label: "Glutes" }, { value: "ABS", label: "Abs" }, { value: "FOREARMS", label: "Forearms" }, { value: "CARDIO", label: "Cardio" }, { value: "FLEXIBILITY", label: "Flexibility" }, { value: "OTHER", label: "Other" }].map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}</select><button type="button" disabled={creating} onClick={() => void createCustom()} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white disabled:opacity-50"><Plus size={15} />Add</button></div>{error && <p role="alert" className="mt-2 text-xs text-red-400">{error}</p>}</section>}
        </div>
      </main>
      <footer className="z-10 shrink-0 bg-canvas px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          <button type="button" onClick={() => persistAndCreate()} disabled={!selectedIds.length || creating}
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-sm font-bold text-white hover:bg-accent/90 disabled:bg-soft disabled:text-muted">
            {creating ? t("Adding…") : t(actionLabel)}
          </button>
        </div>
      </footer>
  </div>
  <Dialog open={musclePickerOpen} onOpenChange={setMusclePickerOpen} title={t("Filter exercises")} page
    className="flex flex-col !overflow-hidden" contentClassName="!mt-3 flex min-h-0 flex-1 flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
    <label className="mb-4 block">
      <span className="mb-1 block text-sm font-semibold">{t('Equipment')}</span>
      <select className={`${filterClass} border-line bg-soft text-ink`} value={draftFilters.equipment}
        onChange={event => setDraftFilters(current => ({ ...current, equipment: event.target.value }))}>
        <option value="">{t('All equipment')}</option>
        {equipmentOptions.map(item => <option key={item} value={item}>{item}</option>)}
      </select>
    </label>
    <h3 className="mb-2 text-sm font-semibold">{t('Muscles')}</h3>
    <label className="relative mb-3 block">
      <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input type="search" aria-label={t("Search muscles")} placeholder={t("Search muscles")} value={muscleSearch}
        onChange={event => setMuscleSearch(event.target.value)}
        className="h-11 w-full rounded-xl border border-line bg-soft pr-3 pl-9 text-base outline-none focus:border-accent" />
    </label>
    {muscleSearchTerm ? (matchingMuscles.length ? (
      <ul aria-label={t("Matching muscles")} className="m-0 list-none p-0">{matchingMuscles.map(renderMuscleOption)}</ul>
    ) : <p role="status" className="px-3 py-3 text-sm text-muted">{t('No matching muscles.')}</p>) : <>
    <button type="button" aria-pressed={!draftFilters.muscle} onClick={() => chooseMuscle("")}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-medium hover:bg-soft aria-pressed:bg-accent-soft aria-pressed:text-accent">
      All muscles{!draftFilters.muscle && <Check size={16} aria-hidden="true" />}
    </button>
    {groupedMuscles.map(({ name, labels }) => labels.length > 0 && (
      <details key={name} name={muscleAccordionId} open={labels.includes(draftFilters.muscle) || undefined} className="group mt-2 border-t border-line pt-1">
        <summary tabIndex={0} className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-3 text-sm font-semibold text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
          {name}
          <ChevronDown size={16} className="shrink-0 text-muted group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ul className="m-0 list-none p-0">
          {labels.map(renderMuscleOption)}
        </ul>
      </details>
    ))}
    </>}
    </div>
    <footer className="grid shrink-0 grid-cols-2 gap-3 border-t border-line bg-canvas pt-3">
      <button type="button" onClick={clearPanelFilters}
        className="min-h-11 w-full rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {t("Clear all")}
      </button>
      <button type="button" onClick={applyFilters}
        className="min-h-11 w-full rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        {t("Apply filters")} <span className="whitespace-nowrap" aria-live="polite">({draftMatchCount.toLocaleString(locale)}<span className="sr-only"> {t("matching exercises")}</span>)</span>
      </button>
    </footer>
  </Dialog>
  <ExerciseDetailsDialog exercise={detailExercise} onClose={() => setDetailExercise(null)} actionLabel={detailExercise && selectedIds.includes(detailExercise.id) ? "Remove from workout" : "Add to workout"} onAction={() => { if (detailExercise) toggleExercise(detailExercise.id); setDetailExercise(null); }} /></>;
};
