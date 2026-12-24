import { ExerciseGuide, exerciseDisplayName, exerciseMatchScore } from "../../components/common/ExerciseGuide";
import { ExerciseGif, MovementPreview, hasExerciseGif } from "../../components/common/ExerciseGif";
import { notify } from "../../lib/notifications";
import { usePagination } from "../../lib/use-pagination";
import { Pagination } from "../../components/common/Pagination";
import { useEffect, useId, useRef, useState } from "react";
import { Input } from "../../components/ui/input";
import type { ExerciseOption } from "./WorkoutForm";
import { useApi } from "../../lib/api-context";

function SelectedMovement({ exercise }: { exercise: ExerciseOption }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="rounded-xl border border-line bg-surface px-3" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer py-3 text-xs font-semibold text-moss">View movement</summary>
      {open && <div className="pb-3"><MovementPreview name={exercise.name} animationUrl={exercise.guide?.animationUrl} /><ExerciseGuide guide={exercise.guide} /></div>}
    </details>
  );
}

export const ExercisePicker = ({ exercises, value, onChange }: {
  exercises: ExerciseOption[];
  value: string;
  onChange: (id: string) => void;
}) => {
  const { api } = useApi();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [customExercises, setCustomExercises] = useState<ExerciseOption[]>([]);
  const options = [...exercises, ...customExercises];
  const selected = options.find((exercise) => exercise.id === value);
  const selectedName = selected ? exerciseDisplayName(selected) : "";
  const [query, setQuery] = useState(selectedName);
  const [customCategory, setCustomCategory] = useState("AUTO");
  const [creating, setCreating] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (value) setQuery(selectedName); }, [selectedName, value]);
  useEffect(() => {
    inputRef.current?.setCustomValidity(value ? "" : "Select a result or add this as a custom exercise.");
  }, [value]);

  const matches = options
    .map(exercise => ({ exercise, score: exerciseMatchScore(exercise, query) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ exercise }) => exercise);
  const pagination = usePagination(matches, 10, query);
  const findByName = (name: string) => {
    const key = name.trim().toLowerCase();
    return options.find(exercise => exercise.name.toLowerCase() === key)
      ?? options.find(exercise => exerciseDisplayName(exercise).toLowerCase() === key)
      ?? options.find(exercise => exercise.aliases?.some(alias => alias.toLowerCase() === key));
  };
  const exactMatch = findByName(query);
  const createCustom = async () => {
    setCreating(true);
    setError(null);
    try {
      const result = await api.request<{ data: ExerciseOption }>("/exercises", {
        method: "POST",
        body: JSON.stringify({ name: query.trim(), ...(customCategory === "AUTO" ? {} : { category: customCategory }) }),
      });
      setCustomExercises((items) => [...items, result.data]);
      setQuery(result.data.name);
      setExpanded(false);
      onChange(result.data.id);
      notify.success("Custom exercise added.");
      inputRef.current?.setCustomValidity("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add custom exercise");
    } finally {
      setCreating(false);
    }
  };

  return <div className="field grid min-w-0 gap-1.5" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setExpanded(false);
  }}>
    <label className="label mb-0 block" htmlFor={id}>Exercise</label>
    <Input
      ref={inputRef}
      id={id}
      className="block w-full min-w-0"
      aria-expanded={expanded}
      aria-controls={`${id}-options`}
      onFocus={() => setExpanded(true)}
      placeholder="Search exercises…"
      value={query}
      required
      maxLength={120}
      disabled={creating}
      autoComplete="off"
      onChange={(event) => {
        const name = event.target.value;
        setQuery(name);
        setExpanded(true);
        setError(null);
        const match = findByName(name);
        onChange(match?.id ?? "");
        event.target.setCustomValidity(match ? "" : "Select a result or add this as a custom exercise.");
      }}
    />
    {!expanded && selected && hasExerciseGif(selected.name) && (
      <SelectedMovement key={selected.id} exercise={selected} />
    )}
    {expanded && <div id={`${id}-options`} className="exercise-search-results mt-2 max-h-52 overflow-y-auto rounded-xl border border-line">
      {pagination.items.map((exercise) => <button
        type="button" key={exercise.id}
        className="flex items-center gap-3 min-h-12 w-full border-b border-line px-3 py-3 text-left text-sm hover:bg-black/5"
        onClick={() => {
          setQuery(exerciseDisplayName(exercise));
          onChange(exercise.id);
          inputRef.current?.setCustomValidity("");
          setExpanded(false);
        }}
      ><ExerciseGif name={exercise.name} animationUrl={exercise.guide?.animationUrl} compact />{exerciseDisplayName(exercise)}</button>)}
      {!matches.length && <p className="p-3 text-xs text-muted">No matching exercise. Add your own below.</p>}
      <Pagination {...pagination} label="exercises" disabled={creating} />
    </div>}
    {query.trim() && !exactMatch && <div className="mt-3 space-y-2"><label className="block text-[11px] text-muted" htmlFor={`${id}-category`}>Muscle group for custom exercise</label><select id={`${id}-category`} className="input w-full text-xs" value={customCategory} disabled={creating} onChange={event => setCustomCategory(event.target.value)}>{[{ value: "AUTO", label: "Use catalog match, otherwise Other" }, { value: "CHEST", label: "Chest" }, { value: "SHOULDER", label: "Shoulders" }, { value: "BACK", label: "Back" }, { value: "LEG", label: "Legs" }, { value: "BICEPS", label: "Biceps" }, { value: "TRICEPS", label: "Triceps" }, { value: "GLUTES", label: "Glutes" }, { value: "ABS", label: "Abs" }, { value: "FOREARMS", label: "Forearms" }, { value: "CARDIO", label: "Cardio" }, { value: "FLEXIBILITY", label: "Flexibility" }, { value: "OTHER", label: "Other" }].map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select><button
      type="button"
      disabled={creating}
      onClick={() => void createCustom()}
      className="mt-2 text-left text-[11px] font-semibold text-[#526b18] disabled:opacity-50"
    >{creating ? "Adding…" : `+ Add “${query.trim()}” as custom`}</button></div>}
    {error && <p role="alert" className="mt-1 text-[11px] text-red-600">{error}</p>}
  </div>;
};
