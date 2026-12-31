import { usePanelParam } from "../../lib/use-panel-param";
import { Dialog } from "../../components/ui/dialog";
import { ArrowDownUp, ArrowLeft, Check, ChevronDown, Clock3, Dumbbell, ListFilter, Plus, Search, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import armsMuscleIcon from "../../assets/muscle-arms.svg";
import backMuscleIcon from "../../assets/muscle-back.svg";
import chestMuscleIcon from "../../assets/muscle-chest.svg";
import coreMuscleIcon from "../../assets/muscle-core.svg";
import legsMuscleIcon from "../../assets/muscle-legs.svg";
import shouldersMuscleIcon from "../../assets/muscle-shoulders.svg";
import { exerciseDisplayName } from "../exercises/exercise-search";
import { useExerciseSearch } from "../exercises/use-exercise-search";
import { ExerciseGif } from "../exercises/ExerciseGif";
import { formatMessage, formatTrainingCount } from "../../lib/format-count";
import { useLanguage } from "../../lib/language";
import { useApi } from "../../lib/api-context";
import { notify } from "../../lib/notifications";
import type { ExerciseOption } from "./WorkoutForm";
import { ExerciseDetailsDialog } from "./ExerciseDetailsDialog";
import { ExerciseFilterDialog } from "./ExerciseFilterDialog";
import {
  buildPickerIndex, emptyExerciseFilters, exerciseEquipment, exerciseSorts, muscleGroupLabel,
  type ExerciseFilters, type ExerciseSort,
} from "./exercise-picker-options";

const recentStorageKey = "laurdo:recent-workout-exercises";
const selectionStorageKey = (userId: string, action: string) => `laurdo:exercise-picker:${userId}:${window.location.pathname}:${action}`;
const readSelectedIds = (key: string): string[] => {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key) ?? "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter((id): id is string => typeof id === "string"))].slice(0, 100) : [];
  } catch { return []; }
};

const getRecentIds = () => {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(recentStorageKey) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, 24) : [];
  } catch {
    return [];
  }
};

const categories = [
  { name: "Chest", image: chestMuscleIcon },
  { name: "Back", image: backMuscleIcon },
  { name: "Shoulders", image: shouldersMuscleIcon },
  { name: "Legs", image: legsMuscleIcon },
  { name: "Arms", image: armsMuscleIcon },
  { name: "Core", image: coreMuscleIcon },
] as const;

const MuscleCategoryIcon = ({ image, name }: { image: string; name: string }) => <img aria-hidden="true" src={image} alt="" className={`object-contain ${name === "Legs" ? "h-11 w-10" : "size-11"}`} />;

export const ExerciseMultiSelect = ({ exercises, onCancel, onCreate, actionLabel = "Create workout", selectionKey, existingIds = [], workoutStyle = false }: {
  exercises: ExerciseOption[];
  onCancel: () => void;
  onCreate: (selected: ExerciseOption[]) => void;
  actionLabel?: string;
  selectionKey?: string;
  existingIds?: string[];
  workoutStyle?: boolean;
}) => {
  const { api, user } = useApi();
  const { t, locale } = useLanguage();
  const selectedStorageKey = selectionKey ?? selectionStorageKey(user?.id ?? "guest", actionLabel);
  const browseRef = useRef<HTMLElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const browseScroll = useRef(0);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(emptyExerciseFilters);
  const [sortOpen, setSortOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => readSelectedIds(selectedStorageKey));
  const [recentIds] = useState<string[]>(getRecentIds);
  const [usage, setUsage] = useState(() => new Map<string, number>());
  const [sortPreference, setSortPreference] = useState<ExerciseSort | null>(null);
  const [usageState, setUsageState] = useState<"loading" | "ready" | "error">("loading");
  const isSearching = Boolean(query.trim());
  const sort = sortPreference ?? (isSearching ? "relevance" : "common");
  const [shownCount, setShownCount] = useState(24);
  const [customCategory, setCustomCategory] = useState("AUTO");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = usePanelParam("preview");
  const detailExercise = exercises.find(item => item.id === preview.value) ?? null;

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
        if (!controller.signal.aborted) {
          setUsage(new Map(data.map(row => [row.exerciseId, row.count])));
          setUsageState("ready");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setUsageState("error");
      });
    return () => controller.abort();
  }, [api]);

  useLayoutEffect(() => {
    if (!detailExercise && browseRef.current) browseRef.current.scrollTop = browseScroll.current;
  }, [detailExercise]);

  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true, sensitivity: "base" }), [locale]);
  const index = useMemo(() => buildPickerIndex(exercises, collator), [exercises, collator]);
  const results = useExerciseSearch(index, query);
  const recentRanks = useMemo(() => new Map(recentIds.map((id, rank) => [id, rank])), [recentIds]);
  const filtered = useMemo(() => results
    .filter(index.matchesFilters(filters))
    .sort(index.compareResults(sort, recentRanks, usage))
    .map(({ exercise }) => exercise), [filters, index, recentRanks, results, sort, usage]);
  const recent = recentIds.map(id => index.byId.get(id)).filter((exercise): exercise is ExerciseOption => Boolean(exercise));
  const exactMatch = index.findByName(query);
  const activeFilters: { label: string; remove: Partial<ExerciseFilters> }[] = [
    ...(filters.group ? [{ label: muscleGroupLabel(filters.group), remove: { group: "" as const } }] : []),
    ...filters.equipment.map(label => ({ label, remove: { equipment: filters.equipment.filter(item => item !== label) } })),
    ...filters.muscles.map(label => ({ label, remove: { muscles: filters.muscles.filter(item => item !== label) } })),
    ...(filters.difficulty ? [{ label: filters.difficulty, remove: { difficulty: "" as const } }] : []),
  ];
  const hasAppliedFilters = activeFilters.length > 0;
  const hasFilters = isSearching || hasAppliedFilters;

  const updateFilters = (next: ExerciseFilters) => {
    setFilters(next);
    setShownCount(24);
  };

  const clearFilters = () => {
    updateFilters(emptyExerciseFilters);
    filterButtonRef.current?.focus();
  };

  const clearSearch = () => {
    setQuery("");
    setShownCount(24);
    setError(null);
  };

  const toggleExercise = (id: string) => existingIds.includes(id) ? undefined : setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  const recordRecent = (selected: ExerciseOption[]) => {
    const ids = selected.map(exercise => exercise.id);
    const updatedRecent = [...ids, ...recentIds.filter(id => !ids.includes(id))].slice(0, 24);
    try { window.localStorage.setItem(recentStorageKey, JSON.stringify(updatedRecent)); } catch { /* Recents are optional. */ }
  };
  const persistAndCreate = () => {
    const selected = selectedIds.map(id => index.byId.get(id)).filter((exercise): exercise is ExerciseOption => Boolean(exercise));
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
    preview.open(exercise.id);
  };
  const renderExerciseRow = (exercise: ExerciseOption) => {
    const selected = existingIds.includes(exercise.id) || selectedIds.includes(exercise.id);
    const muscles = [...new Set([...(exercise.guide?.primaryMuscles ?? []), ...(exercise.guide?.secondaryMuscles ?? [])])].slice(0, 2);
    const equipmentLabel = exerciseEquipment(exercise)[0];
    return <li key={exercise.id} className={`exercise-picker-row flex min-h-[72px] items-center gap-3 border-b border-line/70 px-1 py-2.5 transition-colors last:border-b-0 ${selected ? "bg-accent-soft" : "hover:bg-surface"}`}>
      <button type="button" onClick={() => openDetails(exercise)} className="exercise-picker-image grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-surface focus-visible:outline-2 focus-visible:outline-accent" aria-label={`View ${exerciseDisplayName(exercise)} movement and instructions`}><ExerciseGif name={exercise.name} canonicalName={exercise.canonicalName} compact still /></button>
      <button type="button" onClick={() => openDetails(exercise)} className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-2 focus-visible:outline-accent"><strong className="block break-words text-sm font-semibold leading-snug text-ink">{exerciseDisplayName(exercise)}</strong><span className="mt-1 block truncate text-[11px] text-muted">{muscles.join(" · ") || exercise.category || "Exercise"}{equipmentLabel ? ` · ${t(equipmentLabel)}` : ""}</span></button>
      <button type="button" onClick={() => toggleExercise(exercise.id)} disabled={existingIds.includes(exercise.id)} aria-label={`${existingIds.includes(exercise.id) ? "Already added" : selected ? "Remove" : "Add"} ${exerciseDisplayName(exercise)}`} aria-pressed={selected} className={`exercise-picker-add grid size-11 shrink-0 place-items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${selected ? "bg-accent text-on-bright" : "bg-accent-soft text-accent hover:bg-soft"}`}>{selected ? <Check size={18} /> : <Plus size={19} />}</button>
    </li>;
  };

  return <><div className={`${workoutStyle ? "workout-exercise-picker" : ""} fixed inset-0 z-[75] flex min-h-dvh flex-col overflow-hidden bg-canvas text-ink`}>
      <main ref={browseRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <header className="exercise-picker-header mx-auto flex w-full max-w-xl items-center gap-3 px-4 pt-[max(6px,env(safe-area-inset-top))]">
          <button type="button" onClick={() => { clearSelectionDraft(); onCancel(); }} aria-label={t("Back")}
            className="-ml-2 grid size-11 place-items-center rounded-lg text-ink focus-visible:outline-2 focus-visible:outline-accent">
            <ArrowLeft size={21} aria-hidden="true" />
          </button>
          {workoutStyle && <h1 className="text-2xl font-bold">{t("Add exercise")}</h1>}
        </header>
        <div className="px-4 pt-2 pb-1">
          <div className="mx-auto max-w-xl">
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" size={18} />
              <input className="h-12 w-full appearance-none [&::-webkit-search-cancel-button]:hidden rounded-xl border border-line bg-soft pl-10 pr-12 text-base text-ink outline-none placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent" type="search" aria-label={t("Search exercises")} placeholder={t("Search exercises")} value={query} onChange={event => { setQuery(event.target.value); setShownCount(24); setError(null); }} />
              {query && <button type="button" className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted" onClick={clearSearch} aria-label={t("Clear search")}><X size={17} /></button>}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button type="button" ref={filterButtonRef} aria-haspopup="dialog" aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen(true)}
                className={`flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-accent ${hasAppliedFilters ? "bg-accent-soft text-accent" : "bg-surface text-ink hover:bg-soft"}`}>
                <ListFilter size={16} className="shrink-0 text-accent" aria-hidden="true" />
                {t("Filter")}
                {hasAppliedFilters && <span className="bg-canvas px-1.5 py-0.5 text-xs tabular-nums">{activeFilters.length.toLocaleString(locale)}</span>}
              </button>
              <button type="button" aria-haspopup="dialog" aria-expanded={sortOpen}
                aria-label={t("Sort exercises")} onClick={() => setSortOpen(true)}
                className="flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-lg bg-surface px-2 text-sm font-semibold text-ink hover:bg-soft focus-visible:ring-2 focus-visible:ring-accent">
                <ArrowDownUp size={16} className="shrink-0 text-accent" aria-hidden="true" />
                <span className="truncate">{t(exerciseSorts.find(option => option.id === sort)!.label)}</span>
                <ChevronDown size={14} className="shrink-0 text-muted" aria-hidden="true" />
              </button>
            </div>
            {hasAppliedFilters && <div role="group" aria-label={t("Applied filters")} className="mt-2 flex flex-wrap items-center gap-1.5">
              {activeFilters.map(({ label, remove }, position) => <button key={`${Object.keys(remove)[0]}:${label}`} type="button"
                aria-label={formatMessage(t("Remove {filter} filter"), { filter: t(label) })}
                onClick={event => {
                  const next = activeFilters.length > 1 ? event.currentTarget.parentElement?.querySelectorAll("button")[position + 1] : null;
                  (next ?? filterButtonRef.current)?.focus();
                  updateFilters({ ...filters, ...remove });
                }}
                className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-md bg-accent-soft px-2.5 py-1 text-left text-xs font-medium text-accent hover:bg-soft">
                <span className="wrap-anywhere">{t(label)}</span><X size={14} className="shrink-0" aria-hidden="true" />
              </button>)}
              <button type="button" onClick={clearFilters} className="min-h-9 px-2 text-xs font-semibold text-accent">
                {t("Clear filters")}
              </button>
            </div>}
            {sort === "personal" && (usageState !== "ready" || usage.size === 0) && <p role="status" className="mt-2 text-xs text-muted">
              {t(usageState === "loading" ? "Loading exercise history…" : usageState === "error" ? "Exercise history unavailable" : "No completed exercise history yet")}
            </p>}
          </div>
        </div>

        <div className="mx-auto max-w-xl px-4 pb-5">
          {!query.trim() && <section className="pt-4">
            <h3 className="mb-2.5 text-sm font-semibold">{t("Browse by muscle group")}</h3>
            <div className="exercise-picker-muscles grid grid-cols-3 gap-2 sm:grid-cols-6">
              {categories.map(({ name, image }) => <button key={name} type="button" aria-pressed={filters.group === name}
                onClick={() => updateFilters({ ...filters, group: filters.group === name ? "" : name })}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-colors ${filters.group === name ? "border-accent bg-accent/15 text-accent" : "border-line bg-soft hover:border-accent/50"}`}>
                <MuscleCategoryIcon name={name} image={image} />
                <span className="text-xs font-semibold">{t(muscleGroupLabel(name))}</span>
              </button>)}
            </div>
          </section>}

          {!hasFilters && sort === "common" && recent.length > 0 && <section className="mt-5" aria-labelledby="recent-exercise-heading">
            <h3 id="recent-exercise-heading" className="mb-2.5 flex items-center gap-2 text-sm font-semibold">
              {!workoutStyle && <Clock3 size={16} className="text-accent" aria-hidden="true" />}{t("Recently used")}
            </h3>
            <ul className="m-0 grid list-none snap-x snap-mandatory auto-cols-[calc((100%_-_1rem)/3)] grid-flow-col gap-2 overflow-x-auto px-px pt-px pb-2 sm:auto-cols-[calc((100%_-_2rem)/5)]">
              {recent.slice(0, 8).map(exercise => {
                const selected = existingIds.includes(exercise.id) || selectedIds.includes(exercise.id);
                return <li key={exercise.id} className="min-w-0 snap-start">
                  <button type="button" onClick={() => openDetails(exercise)}
                    aria-label={`${exerciseDisplayName(exercise)}${selected ? " (selected)" : ""}`}
                    className={`group relative flex h-full w-full flex-col overflow-hidden rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${selected ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-accent/50"}`}>
                    <div className="exercise-picker-recent-image grid aspect-[4/3] w-full place-items-center overflow-hidden bg-soft [&_picture]:h-full [&_picture]:w-full [&_picture]:rounded-none [&_img]:h-full [&_img]:w-full">
                      <ExerciseGif name={exercise.name} canonicalName={exercise.canonicalName} still />
                    </div>
                    {selected && <span aria-hidden="true" className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-accent text-on-bright">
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
                <h3 className="text-sm font-semibold">{t(hasFilters ? "Search results" : "All exercises")}</h3>
                <p aria-live="polite" className="text-xs text-muted">{formatTrainingCount(locale, filtered.length, "exercise")}</p>
              </div>
            </div>
          {filtered.length ? <div><ul aria-label={t("Matching exercises")} className="m-0 list-none border-t border-line/70 p-0">{filtered.slice(0, shownCount).map(renderExerciseRow)}</ul>{filtered.length > shownCount && <div className="border-t border-line/70 pt-2 text-center"><p className="text-[11px] text-muted">{Math.min(shownCount, filtered.length).toLocaleString(locale)} / {filtered.length.toLocaleString(locale)}</p><button type="button" className="min-h-11 w-full text-xs font-semibold text-accent" onClick={() => setShownCount(value => value + 24)}>{t("Show more exercises")}</button></div>}</div> : <div className="rounded-2xl border border-line bg-soft p-5 text-center text-sm text-muted"><Dumbbell className="mx-auto mb-2 text-accent" size={20} />
            <p>{t("No matching exercises")}</p>
            {hasAppliedFilters ? <button type="button" className="mt-1 min-h-11 font-semibold text-accent" onClick={clearFilters}>{t("Clear filters")}</button>
              : isSearching && <button type="button" className="mt-1 min-h-11 font-semibold text-accent" onClick={clearSearch}>{t("Clear search")}</button>}
          </div>}
        </section>

        {query.trim() && !exactMatch && <section className="mt-4 rounded-2xl border border-accent/35 bg-accent/[.04] p-3.5"><label className="mb-2 block text-xs font-semibold" htmlFor="custom-exercise-category">Add “{query.trim()}” as a custom exercise</label><div className="flex gap-2"><select id="custom-exercise-category" className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs" value={customCategory} disabled={creating} onChange={event => setCustomCategory(event.target.value)}>{[{ value: "AUTO", label: "Auto muscle group" }, { value: "CHEST", label: "Chest" }, { value: "SHOULDER", label: "Shoulders" }, { value: "BACK", label: "Back" }, { value: "LEG", label: "Legs" }, { value: "BICEPS", label: "Biceps" }, { value: "TRICEPS", label: "Triceps" }, { value: "GLUTES", label: "Glutes" }, { value: "ABS", label: "Abs" }, { value: "FOREARMS", label: "Forearms" }, { value: "CARDIO", label: "Cardio" }, { value: "FLEXIBILITY", label: "Flexibility" }, { value: "OTHER", label: "Other" }].map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}</select><button type="button" disabled={creating} onClick={() => void createCustom()} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-on-bright disabled:opacity-50"><Plus size={15} />Add</button></div>{error && <p role="alert" className="mt-2 text-xs text-red-400">{error}</p>}</section>}
        </div>
      </main>
      <footer className="z-10 shrink-0 bg-canvas px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          <button type="button" onClick={() => workoutStyle && !selectedIds.length ? onCancel() : persistAndCreate()} disabled={creating || (!workoutStyle && !selectedIds.length)}
            className="flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-sm font-bold text-on-bright hover:bg-accent/90 disabled:bg-soft disabled:text-muted">
            {creating ? t("Adding…") : workoutStyle ? `${t("Back to workout")}${selectedIds.length ? ` (${selectedIds.length})` : ""}` : t(actionLabel)}
          </button>
        </div>
      </footer>
  </div>
  <Dialog popup open={sortOpen} onOpenChange={setSortOpen} title={t("Sort exercises")}
    className="!rounded-none !bg-canvas text-ink md:max-w-sm" contentClassName="!mt-3 grid gap-1.5">
    {exerciseSorts.filter(option => isSearching || option.id !== "relevance").map(option =>
      <button key={option.id} type="button" aria-pressed={sort === option.id}
        className="flex min-h-12 items-center justify-between gap-3 bg-surface px-4 py-2 text-left text-sm font-semibold hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent aria-pressed:bg-action aria-pressed:text-on-bright"
        onClick={() => {
          setSortPreference(option.id === "relevance" ? null : option.id);
          setShownCount(24);
          setSortOpen(false);
        }}>
        {t(option.label)}
        {sort === option.id && <Check size={18} aria-hidden="true" />}
      </button>
    )}
  </Dialog>
  {filtersOpen && <ExerciseFilterDialog initialFilters={filters} index={index} results={results}
    workoutStyle={workoutStyle}
    onClose={() => setFiltersOpen(false)}
    onApply={next => { updateFilters(next); setFiltersOpen(false); }} />}
  <ExerciseDetailsDialog exercise={detailExercise} onClose={() => preview.close()} actionLabel={detailExercise && existingIds.includes(detailExercise.id) ? "Already added" : detailExercise && selectedIds.includes(detailExercise.id) ? "Remove from workout" : "Add to workout"} onAction={() => { if (detailExercise) toggleExercise(detailExercise.id); preview.close(); }} /></>;
};
