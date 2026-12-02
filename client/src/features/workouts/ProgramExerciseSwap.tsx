import { useState } from "react";
import { Search } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import type { ExerciseOption } from "./WorkoutForm";
import "./program-enhancements.css";

const categoryLabel = (value: string) => ({ CHEST: "Chest", BACK: "Back", SHOULDER: "Shoulders", BICEPS: "Biceps", TRICEPS: "Triceps", FOREARMS: "Forearms", ABS: "Abs", LEG: "Legs", GLUTES: "Glutes", OTHER: "Other" }[value] ?? value.toLowerCase().replaceAll("_", " "));
export const ProgramExerciseSwap = ({ original, currentId, exercises, onSelect, onClose }: { original: string; currentId?: string; exercises: ExerciseOption[]; onSelect: (exercise: ExerciseOption) => void; onClose: () => void }) => {
  const [query, setQuery] = useState("");
  const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const originalExercise = exercises.find(item => normalize(item.name) === normalize(original));
  const [category, setCategory] = useState(originalExercise?.category ?? "all");
  const visible = exercises.filter(item => (category === "all" || item.category === category) && item.name.toLowerCase().includes(query.trim().toLowerCase()) && normalize(item.name) !== normalize(original));
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }} title="Swap exercise" description={`Replace ${original} in this program. Sets, reps, and rest stay the same; choose a weight appropriate for the replacement.`}>
    <div className="program-swap-controls"><label><span className="sr-only">Search replacement exercises</span><Search size={16} /><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Search the exercise library" /></label><select aria-label="Filter replacements by muscle group" value={category} onChange={event => setCategory(event.target.value)}><option value="all">All muscle groups</option>{[...new Set(exercises.map(item => item.category).filter((value): value is string => Boolean(value)))].sort().map(value => <option key={value} value={value}>{categoryLabel(value)}</option>)}</select></div>
    <p className="program-support-note">Exercises in the same muscle group can use different movement patterns. For programs centered on a specific lift, use the original lift to track that lift’s progress.</p>
    <div className="program-swap-list">{visible.map(item => <button type="button" key={item.id} aria-pressed={currentId === item.id} onClick={() => onSelect(item)}><ActivityTypeIcon type="GYM" size={18} /><span><strong>{item.name}</strong><small>{categoryLabel(item.category ?? "OTHER")}</small></span><span>{currentId === item.id ? "Selected" : "Choose"}</span></button>)}{!visible.length && <p className="program-support-note">No matching exercises. Try another name or choose All muscle groups.</p>}</div>
  </Dialog>;
};
