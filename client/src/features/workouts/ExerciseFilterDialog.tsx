import { Check, ChevronDown, Search } from "lucide-react";
import { useId, useState } from "react";
import { Dialog } from "../../components/ui/dialog";
import { useLanguage } from "../../lib/language";
import { formatTrainingCount } from "../../lib/format-count";
import {
  emptyExerciseFilters, muscleGroupLabel, muscleGroupNames,
  type ExerciseFilters, type ExercisePickerIndex, type ExerciseSearchResult,
} from "./exercise-picker-options";

function toggleOption(options: string[], value: string) {
  return options.includes(value) ? options.filter(option => option !== value) : [...options, value];
}

function FilterOption({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={selected} onClick={onClick}
    className="exercise-filter-option inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-md border border-transparent bg-surface px-3 py-1.5 text-left text-sm leading-snug hover:bg-soft aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent">
    {selected && <Check size={15} className="shrink-0" aria-hidden="true" />}
    <span className="wrap-anywhere">{label}</span>
  </button>;
}

export function ExerciseFilterDialog({ initialFilters, index, results, workoutStyle, onClose, onApply }: {
  initialFilters: ExerciseFilters;
  index: ExercisePickerIndex;
  results: ExerciseSearchResult[];
  workoutStyle: boolean;
  onClose: () => void;
  onApply: (filters: ExerciseFilters) => void;
}) {
  const { t, locale } = useLanguage();
  const [draft, setDraft] = useState(initialFilters);
  const [muscleSearch, setMuscleSearch] = useState("");
  const searchId = useId();
  const accordionName = useId();
  const matchCount = results.filter(index.matchesFilters(draft)).length;
  const muscleQuery = muscleSearch.trim().toLowerCase();
  const muscleTerms = muscleQuery.split(/\s+/);
  const searchedMuscles = muscleQuery
    ? index.availableMuscles.filter(label => muscleTerms.every(term => label.toLowerCase().includes(term)))
    : [];

  const renderMuscle = (label: string) =>
    <li key={label}>
      <button type="button" aria-pressed={draft.muscles.includes(label)}
        onClick={() => setDraft(current => ({ ...current, muscles: toggleOption(current.muscles, label) }))}
        className="exercise-filter-option flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm leading-snug hover:bg-surface aria-pressed:bg-accent-soft aria-pressed:text-accent">
        <span className="wrap-anywhere">{t(label)}</span>
        {draft.muscles.includes(label) && <Check size={16} className="shrink-0" aria-hidden="true" />}
      </button>
    </li>;

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }} title={t("Filter exercises")} page
    className={`${workoutStyle ? "workout-exercise-filters" : ""} flex flex-col !overflow-hidden`}
    titleClassName="!text-2xl !font-bold"
    contentClassName="!mt-4 flex min-h-0 flex-1 flex-col">
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain pb-4">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("Muscle group")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["", ...muscleGroupNames] as const).map(group => <FilterOption key={group}
            label={t(group ? muscleGroupLabel(group) : "All groups")} selected={draft.group === group}
            onClick={() => setDraft(current => ({ ...current, group }))} />)}
        </div>
      </fieldset>

      {index.equipmentLabels.length > 0 && <fieldset className="border-t border-line pt-3 [&>legend]:float-left [&>legend]:w-full">
        <legend className="mb-2 text-sm font-semibold">{t("Equipment")}</legend>
        <div className="clear-both flex flex-wrap gap-2">
          <FilterOption label={t("All equipment")} selected={!draft.equipment.length}
            onClick={() => setDraft(current => ({ ...current, equipment: [] }))} />
          {index.equipmentLabels.map(label => <FilterOption key={label} label={t(label)}
            selected={draft.equipment.includes(label)}
            onClick={() => setDraft(current => ({ ...current, equipment: toggleOption(current.equipment, label) }))} />)}
        </div>
      </fieldset>}

      {index.difficultyOptions.length > 0 && <fieldset className="border-t border-line pt-3 [&>legend]:float-left [&>legend]:w-full">
        <legend className="mb-2 text-sm font-semibold">{t("Difficulty")}</legend>
        <div className="clear-both flex flex-wrap gap-2">
          {(["", ...index.difficultyOptions] as const).map(difficulty => <FilterOption key={difficulty}
            label={t(difficulty || "All levels")} selected={draft.difficulty === difficulty}
            onClick={() => setDraft(current => ({ ...current, difficulty }))} />)}
        </div>
      </fieldset>}

      {index.availableMuscles.length > 0 && <section className="border-t border-line pt-3">
        <label htmlFor={searchId} className="mb-2 block text-sm font-semibold">{t("Specific muscles")}</label>
        <div className="relative mb-2">
          <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-accent" aria-hidden="true" />
          <input id={searchId} type="search" placeholder={t("Search muscles")} value={muscleSearch}
            onChange={event => setMuscleSearch(event.target.value)}
            className="exercise-muscle-search h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-9 text-base outline-none focus:border-accent" />
        </div>
        {draft.muscles.length > 0 && <div className="mb-2 flex flex-wrap gap-2">
          {draft.muscles.map(label => <FilterOption key={label} label={t(label)} selected
            onClick={() => setDraft(current => ({ ...current, muscles: toggleOption(current.muscles, label) }))} />)}
        </div>}
        {muscleQuery ? (searchedMuscles.length ? (
          <ul aria-label={t("Matching muscles")}>{searchedMuscles.map(renderMuscle)}</ul>
        ) : <p role="status" className="px-3 py-2 text-sm text-muted">{t("No matching muscles.")}</p>) : (
          index.groupedMuscles.map(({ name, labels }) => <details key={name} name={accordionName}
            className="group border-b border-line">
            <summary tabIndex={0} className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 text-sm font-medium hover:bg-surface [&::-webkit-details-marker]:hidden">
              {t(muscleGroupLabel(name))}
              <ChevronDown size={16} className="shrink-0 text-muted group-open:rotate-180" aria-hidden="true" />
            </summary>
            <ul className="pb-1">{labels.map(renderMuscle)}</ul>
          </details>)
        )}
      </section>}
    </div>

    <footer className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-stretch gap-2 border-t border-line pt-3 pb-[max(8px,env(safe-area-inset-bottom))]">
      <button type="button" onClick={() => { setDraft(emptyExerciseFilters); setMuscleSearch(""); }}
        className="exercise-filter-option min-h-12 rounded-md px-3 text-sm font-semibold text-ink hover:bg-soft">
        {t("Clear all")}
      </button>
      <button type="button" onClick={() => onApply(draft)}
        className="exercise-filter-option min-h-12 rounded-md bg-action px-3 py-1.5 text-sm font-semibold text-on-bright hover:bg-action-hover">
        {t("Apply filters")}
        <span className="ml-1.5 whitespace-nowrap text-xs font-medium" aria-live="polite">· {formatTrainingCount(locale, matchCount, "exercise")}</span>
      </button>
    </footer>
  </Dialog>;
}
