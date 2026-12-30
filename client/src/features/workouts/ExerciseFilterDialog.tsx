import { Check, ChevronDown, Search } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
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

function FilterSection({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  return <details className="group/section border-b border-line">
    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-2 py-2 text-sm font-semibold hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
      <span className="flex-1">{label}</span>
      {count > 0 && <span className="bg-accent-soft px-2 py-1 text-xs tabular-nums text-accent">{count}</span>}
      <ChevronDown size={16} className="shrink-0 text-muted group-open/section:rotate-180" aria-hidden="true" />
    </summary>
    <div className="px-2 pb-3 pt-1">{children}</div>
  </details>;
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
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
      <fieldset className="mb-2 border-b border-line pb-4">
        <legend className="mb-2 text-sm font-semibold">{t("Muscle group")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["", ...muscleGroupNames] as const).map(group => <FilterOption key={group}
            label={t(group ? muscleGroupLabel(group) : "All groups")} selected={draft.group === group}
            onClick={() => setDraft(current => ({ ...current, group }))} />)}
        </div>
      </fieldset>

      {index.equipmentLabels.length > 0 && <FilterSection label={t("Equipment")} count={draft.equipment.length}>
        <div className="flex flex-wrap gap-2">
          <FilterOption label={t("All equipment")} selected={!draft.equipment.length}
            onClick={() => setDraft(current => ({ ...current, equipment: [] }))} />
          {index.equipmentLabels.map(label => <FilterOption key={label} label={t(label)}
            selected={draft.equipment.includes(label)}
            onClick={() => setDraft(current => ({ ...current, equipment: toggleOption(current.equipment, label) }))} />)}
        </div>
      </FilterSection>}

      {index.difficultyOptions.length > 0 && <FilterSection label={t("Difficulty")} count={draft.difficulty ? 1 : 0}>
        <div className="flex flex-wrap gap-2">
          {(["", ...index.difficultyOptions] as const).map(difficulty => <FilterOption key={difficulty}
            label={t(difficulty || "All levels")} selected={draft.difficulty === difficulty}
            onClick={() => setDraft(current => ({ ...current, difficulty }))} />)}
        </div>
      </FilterSection>}

      {index.availableMuscles.length > 0 && <FilterSection label={t("Specific muscles")} count={draft.muscles.length}>
        <div className="relative mb-2">
          <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-accent" aria-hidden="true" />
          <input type="search" aria-label={t("Search muscles")} placeholder={t("Search muscles")} value={muscleSearch}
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
      </FilterSection>}
    </div>

    <footer className="shrink-0 border-t border-line pt-3 pb-[max(8px,env(safe-area-inset-bottom))]">
      <p className="mb-2 text-center text-xs text-muted" aria-live="polite">
        {formatTrainingCount(locale, matchCount, "exercise")}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => { setDraft(emptyExerciseFilters); setMuscleSearch(""); }}
          className="exercise-filter-option min-h-12 rounded-md border border-line px-2 py-2 text-sm font-semibold text-ink hover:bg-soft">
          {t("Clear all")}
        </button>
        <button type="button" onClick={() => onApply(draft)}
          className="exercise-filter-option min-h-12 rounded-md bg-action px-2 py-2 text-sm font-semibold text-on-bright hover:bg-action-hover">
          {t("Apply filters")}
        </button>
      </div>
    </footer>
  </Dialog>;
}
