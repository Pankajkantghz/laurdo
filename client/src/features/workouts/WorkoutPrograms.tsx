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
import { publishDataChange } from "../../lib/data-sync";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
import { Feedback } from "../../components/common/Feedback";
import type { ExerciseOption, WorkoutInput } from "./WorkoutForm";
import type { Workout } from "./WorkoutsPage";

const programDayButtonClasses = "!inline-flex !min-h-10.5 !items-center !justify-center !gap-2 !rounded-lg !px-4 !py-2.5 text-xs !font-[550] !leading-normal !shadow-none [&>svg]:!size-4 [&>svg]:!shrink-0 max-md:!min-h-11 focus-visible:!outline-2 focus-visible:!outline-offset-[3px] focus-visible:!outline-moss";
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
  const [addingProgram, setAddingProgram] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const addPersonalProgram = async (program: WorkoutProgram) => {
    setAddingProgram(true); setError(null);
    try {
      const catalog = [...exercises];
      const daysToSave = [];
      for (const day of program.days) {
        const prepared = prepareDay(program, day);
        const rows: WorkoutInput["exercises"] = [];
        for (const item of prepared.exercises) {
          if (item.unit || (program.activityType ?? "GYM") !== "GYM") continue;
          let exercise = catalog.find(option => item.exerciseId ? option.id === item.exerciseId : normalise(option.name) === normalise(item.name));
          if (!exercise) {
            const result = await api.request<{ data: ExerciseOption }>("/exercises", { method: "POST", body: JSON.stringify({ name: item.name }) });
            exercise = result.data; catalog.push(exercise);
          }
          rows.push({ exerciseId: exercise.id, sets: firstTarget(item.sets), reps: Number.isFinite(firstTarget(item.reps)) ? firstTarget(item.reps) : 1, weight: null, restSeconds: item.rest, isBodyweight: false, isCompleted: false });
        }
        const instructions = prepared.exercises.map(item => `${item.name}: ${item.sets} × ${item.reps}${item.unit ? ` ${item.unit}` : " reps"}; rest ${item.rest}s.${item.note ? ` ${item.note}.` : ""}`);
        daysToSave.push({ title: day.title, activityType: program.activityType ?? "GYM", comments: [day.note, ...program.rules, ...instructions].filter(Boolean).join("\n"), exercises: rows });
      }
      const result = await api.request<{ data: { title: string } }>("/workouts/personal-programs", { method: "POST", body: JSON.stringify({ title: program.title, description: [program.description, `Weekly schedule: ${program.schedule}`].filter(Boolean).join("\n\n"), days: daysToSave }) });
      publishDataChange();
      notify.success(`“${result.data.title}” added to My programs.`);
      setSelected(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add this program to your account"); }
    finally { setAddingProgram(false); }
  };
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
  if (selected) return (
    <section>
      <Button
        className="!inline-flex !min-h-11 !items-center !justify-center !gap-0.5 !rounded-lg !border-0 !bg-transparent !px-2 !py-1.75 !pl-0.5 !text-sm !font-normal !text-moss !shadow-none hover:!bg-accent-soft hover:!text-moss focus-visible:!outline-2 focus-visible:!outline-offset-2 focus-visible:!outline-moss"
        variant="ghost"
        onClick={() => { setSelected(null); setError(null); }}
      >
        <ChevronLeft size={21} strokeWidth={2} />Programs
      </Button>

      <header className="my-4 md:my-6">
        <span className="text-[11px] leading-[1.6] text-muted">{difficulty(selected.level)} · {selected.days.length} training days · {selected.goal}</span>
        <h2 className="my-2 text-[clamp(24px,2.3vw,30px)] leading-tight font-semibold tracking-[-0.035em]">{selected.title}</h2>
        <p className="max-w-170 text-[13px] leading-[1.65] text-muted">{selected.description}</p>
      </header>

      <ProgramProgression program={selected} onAdd={() => void addPersonalProgram(selected)} adding={addingProgram} />

      <div className="w-full">
        <h3 className="m-0 text-xs leading-normal font-medium text-muted">Your training week</h3>
        <ol className="mt-3 grid list-none grid-cols-4 gap-2 p-0 md:grid-cols-7">
          {selected.schedule.split("·").map((session, index) => {
            const isTrainingDay = selected.days.some(day => day.day === index + 1);
            return (
              <li key={index} className={`min-w-0 rounded-lg px-1.5 py-2 text-center ${isTrainingDay ? "bg-soft" : "bg-transparent"}`}>
                <span className="mb-1 block text-[10px] leading-normal text-muted">Day {index + 1}</span>
                <strong className={`block text-[11px] leading-[1.4] font-medium sm:text-xs ${isTrainingDay ? "" : "text-muted font-normal"}`}>{session.trim()}</strong>
              </li>
            );
          })}
        </ol>
      </div>

      {selected.phases && <section className="rounded-xl border border-line p-5">
        <h3 className="text-sm font-semibold">Training block</h3>
        <p className="text-xs leading-relaxed text-muted">Session cards below show the starting week. Adjust later weeks using this overview.</p>
        <ol className="grid gap-3">{selected.phases.map(phase => <li key={phase.weeks} className="flex flex-wrap justify-between gap-2"><strong>Weeks {phase.weeks}</strong><span className="text-muted">{phase.focus}</span></li>)}</ol>
      </section>}

      <details className="group mt-5 w-full rounded-xl border border-line bg-surface px-4">
        <summary className="flex min-h-11.5 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
          Rest & progression
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-soft text-lg leading-none text-muted before:content-['+'] group-open:before:content-['−']" aria-hidden="true" />
        </summary>
        <div className="grid gap-2 pt-0.5">
          {selected.rules.map(rule => <p key={rule} className="m-0 text-xs leading-[1.8] text-muted">{rule}</p>)}
        </div>
        <p className="mb-4 mt-3 max-w-205 text-[11px] leading-[1.75] text-muted">{(selected.activityType ?? "GYM") !== "GYM" ? "Sessions save as reusable routines. Training blocks, distances, durations, and recovery stay in notes. Enter actual distance and duration when logging the completed session." : "Weight is optional. Record it when logging to track personal records. Saved routines start at the lower set/rep targets; full ranges, progression instructions, substitutions, and timed drills stay in notes."}</p>
      </details>

      {selected.sources && <details className="group mt-4 w-full rounded-xl border border-line bg-surface px-4">
        <summary className="flex min-h-11.5 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
          Research & sources
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-soft text-lg leading-none text-muted before:content-['+'] group-open:before:content-['−']" aria-hidden="true" />
        </summary>
        <p className="text-xs leading-[1.8] text-muted">These session templates adapt the principles below; they are not official plans from these organisations.</p>
        <ul className="grid max-w-205 list-disc gap-2 pb-4 pl-4 text-xs leading-[1.8] text-muted">{selected.sources.map(source => <li key={source.url} className="pl-0.5"><a className="text-moss underline underline-offset-[3px]" href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul>
      </details>}

      <Feedback error={error} loading={Boolean(busy)} />

      <div className="mb-3 mt-7 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-semibold">Session breakdown</h3>
        <span className="text-[11px] text-muted">{selected.days.length} training days</span>
      </div>
      <div className="grid grid-cols-1 items-stretch gap-3">
        {selected.days.map((day, dayIndex) => <details className="group overflow-hidden rounded-xl border border-line bg-surface" key={day.day} name="program-sessions" open={dayIndex === 0 ? true : undefined}>
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 md:gap-3.5 md:px-5.5 md:py-4.5 [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-moss">
            <span className="grid size-8.5 shrink-0 place-items-center rounded-lg bg-soft text-[11px] text-muted group-open:bg-accent-soft group-open:text-moss">{String(day.day).padStart(2,"0")}</span>
            <span className="min-w-0 flex-1">
              <strong className="block text-[13px] leading-[1.6] font-medium">{day.title}</strong>
              <small className="mt-0.75 block text-[10px] text-muted">{day.exercises.length} training blocks</small>
            </span>
            <ChevronDown className="shrink-0 text-muted transition-transform duration-150 group-open:rotate-180" size={17} />
          </summary>
          <CardContent className="flex w-full flex-col px-4 pb-4.5 pt-0 md:pl-17.5 md:pr-5.5 md:pb-5.5">
            {day.note && <p className="text-xs text-muted">{day.note}</p>}
            <ol className="my-5 grid list-none gap-0 p-0 md:mb-6">
              {day.exercises.map((item,index) => <li className="grid grid-cols-[minmax(0,1fr)_minmax(140px,auto)] items-start gap-x-6 border-b border-line py-4 text-[13px] leading-normal first:pt-0 last:border-b-0 max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-3 max-md:gap-y-1 max-md:py-3.5" key={index}>
                <div className="min-w-0 max-md:contents">
                  <strong className="font-medium max-md:col-start-1 max-md:row-start-1">{prepareDay(selected, day).exercises[index].name}</strong>
                  {item.note && <small className="mt-1 block text-[11px] leading-[1.6] text-muted max-md:col-span-full max-md:row-start-2 max-md:mt-0">{item.note}</small>}
                  {(selected.activityType ?? "GYM") === "GYM" && !item.unit && <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted max-md:col-span-full max-md:row-start-3 max-md:mt-1"><button className="inline-flex items-center gap-1 text-moss hover:underline disabled:opacity-50" type="button" disabled={Boolean(busy)} onClick={() => setSwap({ day: day.day, index, original: item.name })}><ArrowLeftRight size={12} />Swap</button>{substitutions[swapId(selected.id, day.day, index, item.name)] && <><small>Originally {item.name}</small><button className="text-moss hover:underline disabled:opacity-50" type="button" disabled={Boolean(busy)} onClick={() => { const next = { ...substitutions }; delete next[swapId(selected.id, day.day, index, item.name)]; rememberSwaps(next); }}>Reset</button></>}</div>}
                </div>
                <span className="whitespace-nowrap text-right tabular-nums max-md:col-start-2 max-md:row-start-1 max-md:text-xs">{item.sets} × {item.reps}{item.unit ? ` ${item.unit}` : ""}<small className="mt-1 block text-[11px] leading-[1.6] text-muted max-md:mt-1">{item.rest ? `${item.rest}s rest` : "Continuous"}</small></span>
              </li>)}
            </ol>
            <div className="mt-auto grid w-full grid-cols-1 gap-2.5 self-end md:w-full md:max-w-95 md:grid-cols-2">
              <Button className={programDayButtonClasses + " !bg-transparent !border !border-line !text-ink hover:!bg-soft"} variant="outline" disabled={Boolean(busy) || !day.exercises.length} onClick={() => void useDay(selected,day,true)}><BookmarkPlus size={16} />Save routine</Button>
              <Button className={programDayButtonClasses} disabled={Boolean(busy)} onClick={() => void useDay(selected,day,false)}><CalendarPlus size={16} />Schedule day</Button>
            </div>
          </CardContent>
        </details>)}
      </div>
      {swap && <ProgramExerciseSwap key={`${selected.id}:${swap.day}:${swap.index}`} original={swap.original} currentId={substitutions[swapId(selected.id, swap.day, swap.index, swap.original)]} exercises={exercises} onClose={() => setSwap(null)} onSelect={exercise => { rememberSwaps({ ...substitutions, [swapId(selected.id, swap.day, swap.index, swap.original)]: exercise.id }); setSwap(null); }} />}
    </section>
  );
  const visible = library.filter(program => (level === "All" || difficulty(program.level) === level) && (focus === "All" || (focus === "Gym" ? program.activityType !== "RUN" : focus === "Speed" ? ["100 m sprint", "400 m sprint", "General speed"].includes(program.goal) : program.goal.startsWith(focus))) && (days === "Any" || program.days.length <= Number(days)) && `${program.title} ${program.goal} ${difficulty(program.level)}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="workout-programs pt-1"><PersonalPrograms exercises={exercises} schedule={schedule} search={search} section={section} /><header className="mb-4 flex items-center justify-between gap-4.5 max-md:mb-4 max-md:items-start"><div><h2 className="text-[17px] leading-[1.4] font-[550] tracking-tight">{section === "all" ? "All programs" : section === "RUN" ? "Running programs" : `${activityLabel(section)} programs`}</h2></div><span className="shrink-0 text-[11px] text-muted max-md:pt-1.25 max-md:text-[10px]">{visible.length} {visible.length === 1 ? "program" : "programs"}</span></header>
    {libraryError && <p role="status" className="text-xs text-muted">{libraryError}</p>}
    <div className="mb-5 grid grid-cols-[repeat(3,minmax(0,190px))_auto] items-end gap-3 max-md:grid-cols-3 max-md:gap-2 [&_.label]:mb-1.5 [&_.label]:text-[11px] [&_.label]:font-[450] [&_.label]:text-muted [&_.themed-select-trigger]:!min-h-9.5 [&_.themed-select-trigger]:!rounded-[7px] [&_.themed-select-trigger]:!bg-transparent [&_.themed-select-trigger]:!px-3 [&_.themed-select-trigger]:!py-2 [&_.themed-select-trigger]:!shadow-none [&_.themed-select-trigger>svg:first-child:not(:last-child)]:hidden max-md:[&_.themed-select-trigger]:!min-h-10.5 max-md:[&_.themed-select-trigger]:!gap-1.25 max-md:[&_.themed-select-trigger]:!px-2 max-md:[&_.themed-select-trigger]:!text-[11px] max-md:[&_.themed-select:last-of-type_.themed-select-options]:left-auto max-md:[&_.themed-select:last-of-type_.themed-select-options]:right-0"><SelectMenu icon={Target} label={section === "GYM" ? "Training goal" : "Focus"} value={focus} onChange={value => setPreferences(current => ({ ...current, focus: value }))} options={focusOptions.map(value => ({ value, label: value === "All" ? "All goals" : value }))} /><SelectMenu icon={CalendarDays} label="Days per week" value={days} onChange={value => setPreferences(current => ({ ...current, days: value }))} options={["Any","2","3","4","5","6"].map(value => ({ value, label: value === "Any" ? "Any schedule" : `Up to ${value} days` }))} /><SelectMenu icon={Signal} label="Level" value={level} onChange={value => setPreferences(current => ({ ...current, level: value }))} options={["All","Easy","Medium","Advanced"].map(value => ({ value, label: value === "All" ? "All levels" : value }))} />{(level !== "All" || focus !== "All" || days !== "Any") && <button type="button" className="inline-flex min-h-10 items-center justify-self-start gap-1.5 px-1 py-2 text-[11px] text-muted hover:text-ink max-md:col-span-full max-md:min-h-7 max-md:py-0" onClick={() => setPreferences({ level: "All", focus: "All", days: "Any" })}><RotateCcw size={13} aria-hidden="true" />Reset filters</button>}</div>
    <div className="grid grid-cols-1 gap-3">{visible.map(program => <Card className="rounded-[10px] shadow-none transition-[transform,border-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-[color-mix(in_srgb,var(--accent)_55%,var(--line))] hover:shadow-[0_8px_24px_rgba(255,112,67,0.08)] active:translate-y-0 active:scale-[0.998] motion-reduce:transform-none motion-reduce:transition-none" key={program.id}><CardContent className="grid w-full grid-cols-[minmax(0,1fr)_180px_150px] items-center gap-x-7 gap-y-1.5 p-[22px_24px] max-[900px]:grid-cols-[minmax(0,1fr)_160px] max-[900px]:gap-x-5.5 max-[900px]:gap-y-2 max-[600px]:grid-cols-1 max-[600px]:gap-2 max-[600px]:p-4.5"><div className="col-start-1 row-start-1 mb-1 flex min-h-7 items-center justify-start gap-3"><span className="grid h-7 min-w-10.5 place-items-center rounded-md border border-line bg-soft px-2 text-[10px] font-semibold tracking-tight tabular-nums text-ink">{programMark(program)}</span><span className="inline-flex items-center gap-1.5 text-[11px] text-muted" data-level={difficulty(program.level)}><i className={`size-1.25 rounded-full ${difficulty(program.level) === "Easy" ? "bg-[#7ba48d]" : difficulty(program.level) === "Medium" ? "bg-[#b79a65]" : "bg-[#b28577]"}`} aria-hidden="true" />{difficulty(program.level)}</span></div><p className="col-start-1 row-start-2 mb-0 text-[10px] font-medium text-muted">{program.goal}</p><h3 className="col-start-1 row-start-3 m-0 min-h-0 text-xl leading-[1.4] font-semibold tracking-tight">{program.title}</h3><p className="col-start-1 row-start-4 m-0 max-w-155 text-xs leading-[1.85] text-muted">{program.description}</p><dl className="[grid-area:1/2/4/3] max-[600px]:[grid-area:auto] max-[600px]:mt-2 my-0 grid grid-cols-2 items-center gap-4.5"><div><dt className="mb-1.5 text-[10px] text-muted">Schedule</dt><dd className="text-[13px] font-medium">{program.days.length} days <small className="text-[11px] font-normal text-muted">/ week</small></dd></div><div><dt className="mb-1.5 text-[10px] text-muted">Structure</dt><dd className="text-[13px] font-medium">{blockLabel(program)}</dd></div></dl><div className="[grid-area:4/2] max-[600px]:[grid-area:auto] mt-1.75 mb-0 grid grid-cols-7 gap-1.25 self-start" aria-label={`Training on days ${program.days.map(day => day.day).join(", ")}`}>{[1,2,3,4,5,6,7].map(day => <span className={`h-0.75 rounded-[2px] ${program.days.some(session => session.day === day) ? "bg-moss opacity-70" : "bg-soft"}`} key={day} aria-hidden="true" />)}</div><Button className="[grid-area:1/3/5] max-[600px]:[grid-area:auto] max-[600px]:mt-2 flex min-h-11 w-full items-center justify-between self-center rounded-lg border-line bg-transparent text-xs text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-moss" variant="outline" onClick={() => { setSelected(program); setError(null); }}>View program <ArrowUpRight className="text-muted" size={16} /></Button></CardContent></Card>)}</div>{!visible.length && <p className="text-sm text-muted">No programs match this activity and filters. Published programs will appear here when available.</p>}</section>;
};
