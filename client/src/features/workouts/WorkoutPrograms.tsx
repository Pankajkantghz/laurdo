import { PersonalPrograms } from "./PersonalPrograms";
import { ProgramProgression } from "./ProgramProgression";
import { ProgramExerciseSwap } from "./ProgramExerciseSwap";
import { activityLabel, type ActivityType } from "../../lib/activity-types";
import { notify } from "../../lib/notifications";
import { useEffect, useState } from "react";
import { ChevronLeft, BookmarkPlus, CalendarPlus, ArrowUpRight, ChevronDown, Target, CalendarDays, Signal, RotateCcw, ArrowLeftRight } from "lucide-react";
import { workoutPrograms, type WorkoutProgram, type ProgramDay } from "./workout-programs";
import { distancePrograms } from "./distance-programs";
import { sprintPrograms } from "./sprint-programs";
import { SelectMenu } from "../../components/common/SelectMenu";
import { useApi } from "../../lib/api-context";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Feedback } from "../../components/common/Feedback";
import type { ExerciseOption, WorkoutInput } from "./WorkoutForm";
import type { Workout } from "./WorkoutsPage";

const firstTarget = (range: string) => Number(range.split(/[–-]/)[0]);
const runningPrograms = [...distancePrograms, ...sprintPrograms.filter(program => ["100m-medium", "400m-medium"].includes(program.id)).map(program => ({ ...program, title: program.title.replace(" · Medium", "") }))];
const difficulty = (level: string) => level === "Beginner" ? "Easy" : level === "Intermediate" ? "Medium" : level;
const programMark = (program: WorkoutProgram) => program.goal === "5K" ? "5K" : program.goal === "10K" ? "10K" : program.goal === "Half marathon" ? "21.1" : program.goal === "Marathon" ? "42.2" : program.goal === "1600 m" ? "1600" : program.goal.startsWith("100") ? "100" : program.goal.startsWith("400") ? "400" : program.activityType && !["GYM", "RUN"].includes(program.activityType) ? activityLabel(program.activityType).toUpperCase() : program.activityType === "RUN" ? "RUN" : ["ppl", "hypertrophy-matrix-ppl"].includes(program.id) ? "PPL" : program.id === "ulul" ? "U/L" : ["pplul", "hypertrophy-matrix-ppl-ul"].includes(program.id) ? "P/U" : program.id === "powerlifting" ? "SBD" : "GYM";
const blockLabel = (program: WorkoutProgram) => program.phases ? `${program.phases.at(-1)?.weeks.split("–").at(-1)} weeks` : program.id === "powerlifting" ? "4 weeks" : "Weekly plan";
const normalise = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
export const WorkoutPrograms = ({ exercises, schedule, search, section }: { section: ActivityType | "all"; exercises: ExerciseOption[]; schedule: (workout: Workout) => void; search: string }) => {
  const { api, user } = useApi();
  const [managedIds, setManagedIds] = useState<string[]>([]);
  const [customPrograms, setCustomPrograms] = useState<WorkoutProgram[]>([]);
  const [libraryError, setLibraryError] = useState("");
  useEffect(() => { let active = true; api.request<{ data: WorkoutProgram[]; managedIds: string[] }>("/programs").then(result => { if (active) { setCustomPrograms(result.data); setManagedIds(result.managedIds ?? []); setLibraryError(""); } }).catch(() => { if (active) setLibraryError("Custom programs are unavailable. Showing the built-in library."); }); return () => { active = false; }; }, [api]);
  const gymLibrary = [...workoutPrograms.filter(program => !managedIds.includes(program.id)), ...customPrograms.filter(program => program.activityType === "GYM")];
  const runLibrary = [...runningPrograms.filter(program => !managedIds.includes(program.id)), ...customPrograms.filter(program => program.activityType === "RUN")];
  const [selected, setSelected] = useState<WorkoutProgram | null>(null);
  const substitutionKey = `laurdo.program-swaps.${user?.id ?? "guest"}`;
  const [substitutions, setSubstitutions] = useState<Record<string, string>>(() => {
    try { const stored: unknown = JSON.parse(localStorage.getItem(substitutionKey) ?? "{}"); return stored && typeof stored === "object" && !Array.isArray(stored) ? Object.fromEntries(Object.entries(stored).filter(([, value]) => typeof value === "string")) : {}; } catch { return {}; }
  });
  const [swap, setSwap] = useState<{ day: number; index: number; original: string } | null>(null);
  const swapId = (programId: string, day: number, index: number, original: string) => `${programId}:${day}:${index}:${normalise(original)}`;
  const rememberSwaps = (next: Record<string, string>) => {
    setSubstitutions(next);
    try { localStorage.setItem(substitutionKey, JSON.stringify(next)); } catch { notify.info("Exercise swaps will last for this session. Browser storage is unavailable."); }
  };
  const prepareDay = (program: WorkoutProgram, day: ProgramDay) => ({ ...day, exercises: day.exercises.map((item, index) => {
    const replacement = !item.unit && (program.activityType ?? "GYM") === "GYM" ? exercises.find(exercise => exercise.id === substitutions[swapId(program.id, day.day, index, item.name)]) : undefined;
    return { ...item, exerciseId: replacement?.id, name: replacement?.name ?? item.name, note: replacement ? [item.note, `Original exercise: ${item.name}. Adjust weight for the replacement.`].filter(Boolean).join(" ") : item.note };
  }) });
  const preferenceKey = `laurdo.program-preferences.${user?.id ?? "guest"}.${section}`;
  const [preferences, setPreferences] = useState<{ level: string; focus: string; days: string }>(() => {
    try { return { level: "All", focus: "All", days: "Any", ...JSON.parse(localStorage.getItem(preferenceKey) ?? "{}") }; } catch { return { level: "All", focus: "All", days: "Any" }; }
  });
  const { level, days } = preferences;
  const library = section === "all" ? [...gymLibrary, ...runLibrary, ...customPrograms.filter(program => !["GYM", "RUN"].includes(program.activityType ?? "GYM"))] : section === "GYM" ? gymLibrary : section === "RUN" ? runLibrary : customPrograms.filter(program => program.activityType === section);
  const focusOptions = section === "RUN" ? ["All", ...new Set(["Foundation", "5K", "10K", "Half marathon", "Marathon", "1600 m", "100 m", "400 m", "Speed", ...runLibrary.map(program => program.goal)])] : ["All", ...new Set(library.map(program => program.goal))];
  const focus = focusOptions.includes(preferences.focus) ? preferences.focus : "All";
  useEffect(() => { try { localStorage.setItem(preferenceKey, JSON.stringify(preferences)); } catch { /* Preferences remain usable in memory. */ } }, [preferenceKey, preferences]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const useDay = async (program: WorkoutProgram, day: ProgramDay, save: boolean) => {
    setBusy(`${day.day}:${save}`); setError(null);
    try {
      const prepared = prepareDay(program, day);
      const catalog = [...exercises];
      const rows: WorkoutInput["exercises"] = [];
      for (const item of prepared.exercises.filter(item => !item.unit && (program.activityType ?? "GYM") === "GYM")) {
        let exercise = catalog.find(option => item.exerciseId ? option.id === item.exerciseId : normalise(option.name) === normalise(item.name));
        if (!exercise) {
          const result = await api.request<{ data: ExerciseOption }>("/exercises", { method: "POST", body: JSON.stringify({ name: item.name }) });
          exercise = result.data; catalog.push(exercise);
        }
        rows.push({ exerciseId: exercise.id, sets: firstTarget(item.sets), reps: Number.isFinite(firstTarget(item.reps)) ? firstTarget(item.reps) : 1, weight: null, isBodyweight: false, restSeconds: item.rest, isCompleted: false });
      }
      const title = `${program.title} — ${day.title}`;
      const comments = [day.note, ...program.rules, ...prepared.exercises.map(item => `${item.name}: ${item.sets} × ${item.reps}${item.unit ? ` ${item.unit}` : " reps"}; rest ${item.rest}s.${item.note ? ` ${item.note}.` : ""}`)].filter(Boolean).join("\n");
      // Keep full session instructions within the existing workout notes limit.
      const notes = comments.slice(0, 2000);
      if (save) {
        if (!rows.length && (program.activityType ?? "GYM") === "GYM") throw new Error("This day has no fixed exercises. Create a custom routine in Saved workouts for your chosen conditioning session.");
        await api.request("/workouts/templates", { method: "POST", body: JSON.stringify({ activityType: program.activityType ?? "GYM", title, comments: notes, exercises: rows }) });
        notify.success(`${day.title} added to Saved workouts.`);
      } else {
        schedule({ id: `${program.id}-${day.day}`, title, comments: notes, status: "PENDING", activityType: program.activityType ?? "GYM", scheduledAt: new Date().toISOString(), workoutExercises: rows.map((item, index) => ({ ...item, id: String(index), exerciseName: catalog.find(option => option.id === item.exerciseId)?.name ?? "Exercise" })) });
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Could not prepare this workout"); }
    finally { setBusy(null); }
  };
  if (selected) return <section className="workout-program-detail"><Button className="program-back-button" variant="ghost" onClick={() => { setSelected(null); setError(null); }}><ChevronLeft size={18} />Programs</Button><header className="program-detail-heading"><span className="program-meta">{difficulty(selected.level)} · {selected.days.length} training days · {selected.goal}</span><h2>{selected.title}</h2><p>{selected.description}</p></header><ProgramProgression program={selected} /><div className="program-schedule"><h3>Your training week</h3><ol className="program-week-strip">{selected.schedule.split("·").map((session, index) => <li key={index} data-training={selected.days.some(day => day.day === index + 1)}><span>Day {index + 1}</span><strong>{session.trim()}</strong></li>)}</ol></div>{selected.phases && <section className="program-block"><h3>Training block</h3><p>Session cards below show the starting week. Adjust later weeks using this overview.</p><ol>{selected.phases.map(phase => <li key={phase.weeks}><strong>Weeks {phase.weeks}</strong><span>{phase.focus}</span></li>)}</ol></section>}<details className="program-guidance" open><summary>Rest & progression<span className="program-guidance-toggle" aria-hidden="true" /></summary><div className="program-guidance-paragraphs">{selected.rules.map(rule => <p key={rule}>{rule}</p>)}</div><p className="program-import-note">{(selected.activityType ?? "GYM") !== "GYM" ? "Sessions save as reusable routines. Training blocks, distances, durations, and recovery stay in notes. Enter actual distance and duration when logging the completed session." : "Weight is optional. Record it when logging to track personal records. Saved routines start at the lower set/rep targets; full ranges, progression instructions, substitutions, and timed drills stay in notes."}</p></details>{selected.sources && <details className="program-guidance program-research"><summary>Research & sources<span className="program-guidance-toggle" aria-hidden="true" /></summary><p>These session templates adapt the principles below; they are not official plans from these organisations.</p><ul>{selected.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul></details>}<Feedback error={error} loading={Boolean(busy)} /><div className="program-session-heading"><h3>Session breakdown</h3><span>{selected.days.length} training days</span></div><div className="program-days program-session-list">{selected.days.map((day, dayIndex) => <details className="program-session" key={day.day} name="program-sessions" open={dayIndex === 0 ? true : undefined}><summary><span className="program-day-number">{String(day.day).padStart(2,"0")}</span><span className="program-session-title"><strong>{day.title}</strong><small>{day.exercises.length} training blocks</small></span><ChevronDown size={17} /></summary><CardContent className="program-day-content">{day.note && <p className="text-xs text-muted">{day.note}</p>}<ol className="program-exercises">{day.exercises.map((item,index) => <li key={index}><div><strong>{prepareDay(selected, day).exercises[index].name}</strong>{item.note && <small>{item.note}</small>}{(selected.activityType ?? "GYM") === "GYM" && !item.unit && <div className="program-exercise-swap-controls"><button type="button" disabled={Boolean(busy)} onClick={() => setSwap({ day: day.day, index, original: item.name })}><ArrowLeftRight size={12} />Swap</button>{substitutions[swapId(selected.id, day.day, index, item.name)] && <><small>Originally {item.name}</small><button type="button" disabled={Boolean(busy)} onClick={() => { const next = { ...substitutions }; delete next[swapId(selected.id, day.day, index, item.name)]; rememberSwaps(next); }}>Reset</button></>}</div>}</div><span>{item.sets} × {item.reps}{item.unit ? ` ${item.unit}` : ""}<small>{item.rest ? `${item.rest}s rest` : "Continuous"}</small></span></li>)}</ol><div className="program-day-actions"><Button variant="outline" disabled={Boolean(busy) || !day.exercises.length} onClick={() => void useDay(selected,day,true)}><BookmarkPlus size={16} />Save routine</Button><Button disabled={Boolean(busy)} onClick={() => void useDay(selected,day,false)}><CalendarPlus size={16} />Schedule day</Button></div></CardContent></details>)}</div>{swap && <ProgramExerciseSwap key={`${selected.id}:${swap.day}:${swap.index}`} original={swap.original} currentId={substitutions[swapId(selected.id, swap.day, swap.index, swap.original)]} exercises={exercises} onClose={() => setSwap(null)} onSelect={exercise => { rememberSwaps({ ...substitutions, [swapId(selected.id, swap.day, swap.index, swap.original)]: exercise.id }); setSwap(null); }} />}</section>;
  const visible = library.filter(program => (level === "All" || difficulty(program.level) === level) && (focus === "All" || (focus === "Gym" ? program.activityType !== "RUN" : focus === "Speed" ? ["100 m sprint", "400 m sprint", "General speed"].includes(program.goal) : program.goal.startsWith(focus))) && (days === "Any" || program.days.length <= Number(days)) && `${program.title} ${program.goal} ${difficulty(program.level)}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="workout-programs programs-balanced programs-simple"><PersonalPrograms exercises={exercises} schedule={schedule} search={search} section={section} /><header className="program-simple-heading"><div><h2>{section === "all" ? "All programs" : section === "RUN" ? "Running programs" : `${activityLabel(section)} programs`}</h2></div><span>{visible.length} {visible.length === 1 ? "program" : "programs"}</span></header>
    {libraryError && <p role="status" className="text-xs text-muted">{libraryError}</p>}
    <div className="program-simple-filters"><SelectMenu icon={Target} label={section === "GYM" ? "Training goal" : "Focus"} value={focus} onChange={value => setPreferences(current => ({ ...current, focus: value }))} options={focusOptions.map(value => ({ value, label: value === "All" ? "All goals" : value }))} /><SelectMenu icon={CalendarDays} label="Days per week" value={days} onChange={value => setPreferences(current => ({ ...current, days: value }))} options={["Any","2","3","4","5","6"].map(value => ({ value, label: value === "Any" ? "Any schedule" : `Up to ${value} days` }))} /><SelectMenu icon={Signal} label="Level" value={level} onChange={value => setPreferences(current => ({ ...current, level: value }))} options={["All","Easy","Medium","Advanced"].map(value => ({ value, label: value === "All" ? "All levels" : value }))} />{(level !== "All" || focus !== "All" || days !== "Any") && <button type="button" className="program-reset-filters" onClick={() => setPreferences({ level: "All", focus: "All", days: "Any" })}><RotateCcw size={13} aria-hidden="true" />Reset filters</button>}</div>
    <div className="workout-plans-grid program-library-grid program-library-rows">{visible.map(program => <Card className="program-library-card" key={program.id}><CardContent className="program-overview"><div className="program-overview-top"><span className="program-card-mark">{programMark(program)}</span><span className="program-level-tag" data-level={difficulty(program.level)}><i aria-hidden="true" />{difficulty(program.level)}</span></div><p className="program-card-category">{program.goal}</p><h3>{program.title}</h3><p className="program-description">{program.description}</p><dl className="program-card-facts"><div><dt>Schedule</dt><dd>{program.days.length} days <small>/ week</small></dd></div><div><dt>Structure</dt><dd>{blockLabel(program)}</dd></div></dl><div className="program-week-preview" aria-label={`Training on days ${program.days.map(day => day.day).join(", ")}`}>{[1,2,3,4,5,6,7].map(day => <span key={day} data-training={program.days.some(session => session.day === day)} aria-hidden="true" />)}</div><Button className="program-view-button" variant="outline" onClick={() => { setSelected(program); setError(null); }}>View program <ArrowUpRight size={16} /></Button></CardContent></Card>)}</div>{!visible.length && <p className="text-sm text-muted">No programs match this activity and filters. Published programs will appear here when available.</p>}</section>;
};
