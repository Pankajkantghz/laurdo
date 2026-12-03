import { useState } from "react";
import { Search } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import type { ExerciseOption } from "./WorkoutForm";

const categoryLabel = (value: string) => ({ CHEST: "Chest", BACK: "Back", SHOULDER: "Shoulders", BICEPS: "Biceps", TRICEPS: "Triceps", FOREARMS: "Forearms", ABS: "Abs", LEG: "Legs", GLUTES: "Glutes", OTHER: "Other" }[value] ?? value.toLowerCase().replaceAll("_", " "));
export const ProgramExerciseSwap = ({ original, currentId, exercises, onSelect, onClose }: { original: string; currentId?: string; exercises: ExerciseOption[]; onSelect: (exercise: ExerciseOption) => void; onClose: () => void }) => {
  const [query, setQuery] = useState("");
  const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const originalExercise = exercises.find(item => normalize(item.name) === normalize(original));
  const [category, setCategory] = useState(originalExercise?.category ?? "all");
  const visible = exercises.filter(item => (category === "all" || item.category === category) && item.name.toLowerCase().includes(query.trim().toLowerCase()) && normalize(item.name) !== normalize(original));
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }} title="Swap exercise" description={`Replace ${original} in this program. Sets, reps, and rest stay the same; choose a weight appropriate for the replacement.`}>
    <div className="mb-3.5 grid grid-cols-[minmax(0,1fr)_160px] gap-2.5 max-md:grid-cols-1"><label className="flex items-center gap-2 rounded-[7px] border border-line p-2.5"><span className="sr-only">Search replacement exercises</span><Search size={16} /><input className="min-w-0 w-full bg-transparent text-xs outline-none" autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Search the exercise library" /></label><select className="min-w-0 rounded-[7px] border border-line bg-surface p-2.5 text-[11px]" aria-label="Filter replacements by muscle group" value={category} onChange={event => setCategory(event.target.value)}><option value="all">All muscle groups</option>{[...new Set(exercises.map(item => item.category).filter((value): value is string => Boolean(value)))].sort().map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></div>
    <p className="text-[11px] leading-[1.8] text-muted">Exercises in the same muscle group can use different movement patterns. For programs centered on a specific lift, use the original lift to track that lift’s progress.</p>
    <div className="mt-4 grid max-h-85 gap-1 overflow-auto">{visible.map(item => <button className="flex items-center gap-3 rounded-[7px] p-3 text-left hover:bg-soft aria-pressed:bg-soft" type="button" key={item.id} aria-pressed={currentId === item.id} onClick={() => onSelect(item)}><ActivityTypeIcon type="GYM" size={18} /><span className="min-w-0 flex-1"><strong className="block text-xs font-medium">{item.name}</strong><small className="mt-1 block text-[10px] text-muted">{categoryLabel(item.category ?? "OTHER")}</small></span><span className="text-[10px] text-moss">{currentId === item.id ? "Selected" : "Choose"}</span></button>)}{!visible.length && <p className="text-[11px] leading-[1.8] text-muted">No matching exercises. Try another name or choose All muscle groups.</p>}</div>
  </Dialog>;
};
