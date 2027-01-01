import { formatTrainingCount } from "../../../lib/format-count";
import { useLanguage } from "../../../lib/language";
import { PersonalPrograms } from "./PersonalPrograms";
import { ProgramExerciseSwap } from "./ProgramExerciseSwap";
import { type ActivityType } from "../../../lib/activity-types";
import { notify } from "../../../lib/notifications";
import { useEffect, useMemo, useState } from "react";
import { BookmarkPlus, ChevronRight, ChevronDown, CalendarDays, SlidersHorizontal, RotateCcw, ArrowLeftRight, List, MoreVertical, Play } from "lucide-react";
import { workoutPrograms, type WorkoutProgram, type ProgramDay } from "./workout-programs";
import { distancePrograms } from "./distance-programs";
import { sprintPrograms } from "./sprint-programs";
import { BackButton } from "../../../components/common/BackButton";
import { ActivityTypeIcon } from "../../../components/common/ActivityTypeIcon";
import { Dialog } from "../../../components/ui/dialog";
import { useApi } from "../../../lib/api-context";
import { buildTrainingDay, programCatalog, programExamples, resolveDay, scheduledSession, swapId, type TrainingDay } from "./program-day";
import { Button } from "../../../components/ui/button";
import { CardContent } from "../../../components/ui/card";
import { Feedback } from "../../../components/common/Feedback";
import { exerciseDisplayName } from "../../exercises/ExerciseGuide";
import { ExerciseGif } from "../../exercises/ExerciseGif";
import type { ExerciseOption } from "../WorkoutForm";
import type { Workout } from "../WorkoutsPage";
import type { WorkoutTemplate } from "../routines/SavedWorkouts";
import { useOpenExercise } from "../ExerciseRoute";
import { planFromProfile } from "../../auth/personalized-plan";
import { PersonalizedPlanDialog } from "../../auth/PersonalizedPlanDialog";

const runningPrograms = [...distancePrograms, ...sprintPrograms.filter(program => ["100m-medium", "400m-medium"].includes(program.id)).map(program => ({ ...program, title: program.title.replace(" · Medium", "") }))];
const difficulty = (level: string) => level === "Beginner" ? "Easy" : level === "Intermediate" ? "Medium" : level;
export const WorkoutPrograms = ({ exercises, schedule, startRoutine, search, section, programId, onSelect, onBack, compact }: {
  programId?: string;
  onSelect: (id: string) => void;
  onBack: () => void;
  compact: boolean;
  section: ActivityType | "all";
  exercises: ExerciseOption[];
  schedule: (workout: Workout) => void;
  startRoutine: (routine: WorkoutTemplate) => void;
  search: string;
}) => {
  const { t, locale } = useLanguage();
  const { api, user } = useApi();
  const profilePlan = useMemo(() => planFromProfile(user), [user]);
  const [profilePlanOpen, setProfilePlanOpen] = useState(false);
  const [managedIds, setManagedIds] = useState<string[]>([]);
  const [customPrograms, setCustomPrograms] = useState<WorkoutProgram[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryError, setLibraryError] = useState("");
  const [libraryLimit, setLibraryLimit] = useState(6);
  useEffect(() => { let active = true; api.request<{ data: WorkoutProgram[]; managedIds: string[] }>("/programs").then(result => { if (active) { setCustomPrograms(result.data); setManagedIds(result.managedIds ?? []); setLibraryError(""); } }).catch(() => { if (active) setLibraryError("Custom programs are unavailable. Showing the built-in library."); }).finally(() => { if (active) setLibraryLoading(false); }); return () => { active = false; }; }, [api]);
  const gymLibrary = [...workoutPrograms.filter(program => !managedIds.includes(program.id)), ...customPrograms.filter(program => program.activityType === "GYM")];
  const runLibrary = [...runningPrograms.filter(program => !managedIds.includes(program.id)), ...customPrograms.filter(program => program.activityType === "RUN")];
  const library = section === "all" ? [...gymLibrary, ...runLibrary, ...customPrograms.filter(program => !["GYM", "RUN"].includes(program.activityType ?? "GYM"))] : section === "GYM" ? gymLibrary : section === "RUN" ? runLibrary : customPrograms.filter(program => program.activityType === section);
  const selected = programId ? library.find(program => program.id === programId) : undefined;
  const [openDay, setOpenDay] = useState<number | null>(null);
  useEffect(() => {
    if (selected) window.scrollTo({ top: 0, behavior: "instant" });
  }, [selected]);
  const substitutionKey = `laurdo.program-swaps.${user?.id ?? "guest"}`;
  const [substitutions, setSubstitutions] = useState<Record<string, string>>(() => {
    try { const stored: unknown = JSON.parse(localStorage.getItem(substitutionKey) ?? "{}"); return stored && typeof stored === "object" && !Array.isArray(stored) ? Object.fromEntries(Object.entries(stored).filter(([, value]) => typeof value === "string")) : {}; } catch { return {}; }
  });
  const [swap, setSwap] = useState<{ day: number; index: number; original: string } | null>(null);
  const openExercise = useOpenExercise();
  const catalog = useMemo(() => programCatalog(exercises), [exercises]);
  const [importDay, setImportDay] = useState<TrainingDay | null>(null);
  const rememberSwaps = (next: Record<string, string>) => {
    setSubstitutions(next);
    try { localStorage.setItem(substitutionKey, JSON.stringify(next)); } catch { notify.info("Exercise swaps will last for this session. Browser storage is unavailable."); }
  };
  const preferenceKey = `laurdo.program-preferences.${user?.id ?? "guest"}.${section}`;
  const [preferences, setPreferences] = useState<{ level: string; focus: string; days: string }>(() => {
    try { return { level: "All", focus: "All", days: "Any", ...JSON.parse(localStorage.getItem(preferenceKey) ?? "{}") }; } catch { return { level: "All", focus: "All", days: "Any" }; }
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState(preferences);
  const { level, days } = preferences;
  useEffect(() => { setLibraryLimit(6); }, [section, search, level, days, preferences.focus]);
  const focusOptions = section === "RUN" ? ["All", ...new Set(["Foundation", "5K", "10K", "Half marathon", "Marathon", "1600 m", "100 m", "400 m", "Speed", ...runLibrary.map(program => program.goal)])] : ["All", ...new Set(library.map(program => program.goal))];
  const focus = focusOptions.includes(preferences.focus) ? preferences.focus : "All";
  useEffect(() => { try { localStorage.setItem(preferenceKey, JSON.stringify(preferences)); } catch { /* Preferences remain usable in memory. */ } }, [preferenceKey, preferences]);
  const [busy, setBusy] = useState<string | null>(null);
  const [addingProgram, setAddingProgram] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const addPersonalProgram = async (program: WorkoutProgram) => {
    setAddingProgram(true);
    setError(null);
    try {
      const created = new Map<string, ExerciseOption>();
      const daysToSave: TrainingDay[] = [];
      for (const day of program.days) {
        const items = resolveDay(program, day, catalog, substitutions);
        daysToSave.push(await buildTrainingDay(api, program, day, items, created));
      }
      const result = await api.request<{ data: { title: string } }>("/workouts/personal-programs", {
        method: "POST",
        body: JSON.stringify({ title: program.title, description: "", days: daysToSave }),
      });
      notify.success(`“${result.data.title}” added to My programs.`);
      onBack();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add this program to your account"); }
    finally { setAddingProgram(false); }
  };
  const useDay = async (program: WorkoutProgram, day: ProgramDay, action: "start" | "save" | "schedule" | "import") => {
    setBusy(`${day.day}:${action}`);
    setError(null);
    try {
      const created = new Map<string, ExerciseOption>();
      const items = resolveDay(program, day, catalog, substitutions);
      const trainingDay = await buildTrainingDay(api, program, day, items, created);
      const title = `${program.title} — ${day.title}`.slice(0, 200);
      const routine = { ...trainingDay, title, id: `${program.id}-${day.day}` };
      if (action === "import") {
        setImportDay(trainingDay);
      } else if (action === "start") {
        startRoutine(routine);
      } else if (action === "save") {
        await api.request("/workouts/templates", { method: "POST", body: JSON.stringify({ ...trainingDay, title }) });
        notify.success(`${day.title} added to Saved workouts.`);
      } else {
        schedule(scheduledSession(routine, [...exercises, ...created.values()]));
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Could not prepare this workout"); }
    finally { setBusy(null); }
  };
  if (programId && !selected) {
    if (libraryLoading) return <p role="status">Loading program…</p>;
    return <section className="grid gap-3">
      <header className="flex items-center gap-3"><BackButton label="Back to programs" onClick={onBack} /><h1 className="text-lg font-semibold">{t("Programs")}</h1></header>
      <p role="alert">{libraryError || "This program is unavailable."}</p>
    </section>;
  }
  if (selected) {
    const isStrengthProgram = (selected.activityType ?? "GYM") === "GYM";
    const disabled = addingProgram || Boolean(busy) || (isStrengthProgram && !exercises.length);
    const movementTags = isStrengthProgram ? ["Bench", "Squat", "Deadlift"].filter(movement =>
      selected.days.some(day => day.exercises.some(exercise => exercise.name.toLowerCase().includes(movement.toLowerCase())))) : [];
    return (
    <section className="grid min-w-0 gap-3">
      <header className="flex items-center gap-3">
        <BackButton label="Back to programs" onClick={onBack} />
        <h1 className="text-lg font-semibold">{t("Programs")}</h1>
      </header>

      <header className="bg-surface p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-medium">
          <span className="text-accent">{t(difficulty(selected.level))}</span>
          <span className="text-muted">{formatTrainingCount(locale, selected.days.length, "daysPerWeek")}</span>
        </div>
        <h2 className="mt-2 text-base leading-tight font-bold tracking-tight sm:text-xl">{selected.title}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{selected.description}</p>
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-muted">
          <span className="bg-soft px-2 py-1">{formatTrainingCount(locale, selected.days.length, "session")}</span>
          {movementTags.map(tag => <span key={tag} className="bg-soft px-2 py-1">{t(tag)}</span>)}
        </div>
        <Button className="mt-3 min-h-10 w-full rounded-none bg-action px-3 text-xs font-semibold text-on-bright hover:bg-action-hover" type="button"
          onClick={() => void addPersonalProgram(selected)} disabled={disabled}>
          <span aria-hidden="true">+</span>{addingProgram ? t("Adding program…") : t("Add to My programs")}
        </Button>
      </header>

      <Feedback error={error} loading={Boolean(busy)} />

      <h3 className="text-sm font-semibold">{t('Sessions')}</h3>
      <div className="grid grid-cols-1 items-stretch gap-1 bg-surface">
        {selected.days.map(day => {
          const expanded = openDay === day.day;
          return <article className="relative bg-surface ring-1 ring-inset ring-line" key={day.day}>
          <div className="flex min-h-14 items-center gap-1.5 px-2.5 py-2 sm:gap-2 sm:px-3.5 md:gap-3 md:px-5.5 md:py-3">
            <button type="button" className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:gap-3" aria-expanded={expanded} aria-controls={expanded ? `program-session-${selected.id}-${day.day}` : undefined} onClick={() => setOpenDay(current => current === day.day ? null : day.day)}>
              <span className={`grid size-7 shrink-0 place-items-center text-[11px] ${expanded ? "bg-accent-soft text-accent" : "bg-soft text-muted"}`}>{String(day.day).padStart(2,"0")}</span>
              <span className="min-w-0 flex-1">
                <strong className="block wrap-anywhere text-[13px] leading-[1.35] font-semibold">{day.title}</strong>
                <small className="mt-0.5 block text-[11px] text-muted">{isStrengthProgram ? formatTrainingCount(locale, day.exercises.length, "exercise") : `${day.exercises.length} training blocks`}</small>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`${day.title} actions`}>
              {isStrengthProgram && <button type="button" className="grid size-8 shrink-0 place-items-center bg-action text-on-bright transition-colors hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-50" aria-label={`Start ${day.title}`} title="Start workout" disabled={disabled || !day.exercises.length} onClick={() => void useDay(selected, day, "start")}><Play size={14} fill="currentColor" aria-hidden="true" /></button>}
              <details className="relative" onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.removeAttribute("open");
              }} onKeyDown={event => {
                if (event.key === "Escape") {
                  event.currentTarget.removeAttribute("open");
                  event.currentTarget.querySelector("summary")?.focus();
                }
              }}>
                <summary className="grid size-9 cursor-pointer list-none place-items-center text-accent hover:bg-soft [&::-webkit-details-marker]:hidden" aria-label={`More actions for ${day.title}`}><MoreVertical size={16} /></summary>
                <div className="absolute right-0 top-full z-30 mt-1 grid w-48 gap-0.5 border border-line bg-surface p-1 shadow-[0_8px_24px_#0005]">
                  <button type="button" className="flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-xs font-medium text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
                    disabled={disabled || (isStrengthProgram && !day.exercises.length)} onClick={event => {
                      event.currentTarget.closest("details")?.removeAttribute("open");
                      void useDay(selected, day, "schedule");
                    }}><span className="grid size-4 shrink-0 place-items-center text-accent"><CalendarDays size={15} aria-hidden="true" /></span>{isStrengthProgram ? t("Plan workout") : t("Plan session")}</button>
                  <button type="button" className="flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-xs font-medium text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50" disabled={disabled || !day.exercises.length} onClick={event => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    void useDay(selected, day, "save");
                  }}><span className="grid size-4 shrink-0 place-items-center text-accent"><BookmarkPlus size={15} aria-hidden="true" /></span>{t("Save as routine")}</button>
                  <button type="button" className="flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-xs font-medium text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent" onClick={event => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    setOpenDay(current => current === day.day ? null : day.day);
                  }}><span className="grid size-4 shrink-0 place-items-center text-accent"><List size={15} aria-hidden="true" /></span>{expanded ? t("Hide exercises") : t("View exercises")}</button>
                </div>
              </details>
            </div>
          </div>
          {expanded && <CardContent id={`program-session-${selected.id}-${day.day}`} className="flex w-full flex-col border-t border-line px-4 pb-4.5 pt-3 md:pl-17.5 md:pr-5.5 md:pb-5.5">
            {day.note && <p className="text-xs text-muted">{day.note}</p>}
            <ol className="my-2 grid list-none gap-1.5 p-0">
              {resolveDay(selected, day, catalog, substitutions).map((displayExercise, index) => {
                const item = day.exercises[index];
                const matchingExercise = displayExercise.exercise;
                const name = matchingExercise ? exerciseDisplayName(matchingExercise) : displayExercise.name;
                return <li className="flex min-w-0 items-center gap-2 bg-soft px-2 py-1.5" key={index}>
                  {isStrengthProgram ? <button type="button" aria-label={`View details for ${name}`} aria-haspopup="dialog"
                    className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                    onClick={() => openExercise(matchingExercise ?? { id: displayExercise.id, name })}>
                    <span className="block size-8 shrink-0 overflow-hidden bg-soft [&>img]:!size-full [&>span]:!size-full [&>img]:rounded-none [&>span]:rounded-none">
                      <ExerciseGif name={programExamples(displayExercise.name)[0] ?? displayExercise.name} compact still />
                    </span>
                    <span className="min-w-0">
                      <span className="block wrap-anywhere text-xs leading-snug"><strong>{item.sets} {Number(item.sets) === 1 ? "set" : "sets"}</strong> {name}</span>
                      <small className="mt-0.5 block text-[11px] text-muted">{item.reps}{item.unit ? ` ${item.unit}` : " reps"}{item.rest ? ` · ${item.rest}s rest` : ""}</small>
                    </span>
                  </button> : <div className="min-w-0 flex-1">
                    <strong className="block text-xs">{name}</strong>
                    <small className="text-[11px] text-muted">{item.sets} × {item.reps}{item.unit ? ` ${item.unit}` : ""}</small>
                  </div>}
                  {isStrengthProgram && !item.unit && <button type="button" aria-label={`Swap ${name}`} title={t("Swap")} disabled={disabled}
                    className="grid size-9 shrink-0 place-items-center text-accent hover:bg-accent-soft disabled:opacity-50"
                    onClick={() => setSwap({ day: day.day, index, original: item.name })}><ArrowLeftRight size={15} /></button>}
                  {item.note && <span className="sr-only">{item.note}</span>}
                  {displayExercise.swapped && <button className="shrink-0 text-xs text-accent hover:underline" type="button" disabled={disabled} title={`Originally ${item.name}`} onClick={() => { const next = { ...substitutions }; delete next[displayExercise.id]; rememberSwaps(next); }}>{t("Reset")}</button>}
                </li>;
              })}
            </ol>
            {day.exercises.length > 0 && <Button type="button" variant="outline" className="min-h-11 w-full text-xs sm:w-fit"
              disabled={disabled} onClick={() => void useDay(selected, day, "import")}>
              <BookmarkPlus size={16} className="text-accent" />Add day to program
            </Button>}
          </CardContent>}
        </article>;
        })}
      </div>
      <details className="group w-full bg-surface px-4">
        <summary className="flex min-h-11.5 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
          Program instructions
          <ChevronDown size={17} className="shrink-0 text-muted transition-transform group-open:rotate-180 group-open:text-accent" aria-hidden="true" />
        </summary>
        <ul className="grid gap-2 pb-4 pt-0.5 text-xs leading-relaxed text-muted">{selected.rules.map(rule => <li key={rule}>{rule}</li>)}</ul>
        {selected.phases && <p className="border-t border-line py-3 text-xs leading-relaxed text-muted">Training block · {selected.phases.map(phase => `Weeks ${phase.weeks}: ${phase.focus}`).join(" · ")}</p>}
        {selected.sources && <ul className="grid list-disc gap-2 border-t border-line py-3 pl-4 text-xs leading-relaxed text-muted">{selected.sources.map(source => <li key={source.url}><a className="text-moss underline underline-offset-[3px]" href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul>}
      </details>

      {importDay && <PersonalPrograms exercises={exercises} schedule={schedule} startRoutine={startRoutine}
        search="" section={selected.activityType ?? "GYM"} importing={{ day: importDay, close: () => setImportDay(null) }}
        importedDescriptions={library.map(program => [program.description, program.schedule].filter(Boolean).join("\n\n").slice(0, 2000))} />}

      {swap && <ProgramExerciseSwap key={`${selected.id}:${swap.day}:${swap.index}`} original={swap.original} originalExercise={catalog.original(selected.id, swap.original)} currentId={substitutions[swapId(selected.id, swap.day, swap.index, swap.original)]} exercises={exercises} onClose={() => setSwap(null)} onSelect={exercise => { rememberSwaps({ ...substitutions, [swapId(selected.id, swap.day, swap.index, swap.original)]: exercise.id }); setSwap(null); }} />}
    </section>
    );
  }
  const visible = compact ? library : library.filter(program => (level === "All" || difficulty(program.level) === level) && (focus === "All" || (focus === "Gym" ? program.activityType !== "RUN" : focus === "Speed" ? ["100 m sprint", "400 m sprint", "General speed"].includes(program.goal) : program.goal.startsWith(focus))) && (days === "Any" || program.days.length <= Number(days)) && `${program.title} ${program.goal} ${difficulty(program.level)}`.toLowerCase().includes(search.toLowerCase()));
  const hasFilters = level !== "All" || focus !== "All" || days !== "Any";
  return <section className="workout-programs min-w-0 pt-1">
    {profilePlan && (section === "all" || profilePlan.sessions.some(session => session.activityType === section)) && <div className="mb-4 grid gap-2 bg-accent-soft p-3">
      <h2 className="font-semibold">{t("Program from your onboarding")}</h2>
      <p className="text-xs text-muted">{t("Build a starting week using your goals, equipment and training days.")}</p>
      <button type="button" className="min-h-11 bg-action px-3 text-sm font-semibold text-on-bright" onClick={() => setProfilePlanOpen(true)}>{t("Preview my program")}</button>
    </div>}
    {profilePlan && profilePlanOpen && <PersonalizedPlanDialog plan={profilePlan} close={() => setProfilePlanOpen(false)} />}
    <PersonalPrograms exercises={exercises} schedule={schedule} startRoutine={startRoutine} search={search} section={section} importedDescriptions={library.map(program => [program.description, program.schedule].filter(Boolean).join("\n\n").slice(0, 2000))} />
    <header className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2"><h2 className="text-base font-bold">{t("Program library")}</h2><span className="bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">{visible.length}</span></div>
      {!compact && <button type="button" className="inline-flex min-h-10 items-center gap-1.5 bg-surface px-3 text-xs font-semibold text-accent hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent" onClick={() => { setDraft(preferences); setFilterOpen(true); }}><SlidersHorizontal size={15} />{t("Filters")}{hasFilters && <span className="size-2 bg-accent" />}</button>}
    </header>
    {libraryError && <p role="status" className="text-xs text-muted">{libraryError}</p>}
    {!compact && <Dialog popup squarePopup open={filterOpen} onOpenChange={setFilterOpen} title={t("Program filters")} className="!w-[min(420px,100vw)]">
      <div className="grid gap-4">
        <label className="grid gap-1.5 text-xs text-muted">{t("Focus")}
          <select className="min-h-11 w-full bg-soft px-3 text-sm text-ink" value={draft.focus} onChange={event => setDraft(current => ({ ...current, focus: event.target.value }))}>
            {focusOptions.map(value => <option key={value} value={value}>{value === "All" ? t("All goals") : value}</option>)}
          </select>
        </label>
        {([{ key: "days", label: "Days per week", values: ["Any","2","3","4","5","6"] }, { key: "level", label: "Level", values: ["All","Easy","Medium","Advanced"] }] as const).map(group =>
          <fieldset key={group.key} className="grid gap-1.5">
            <legend className="mb-2 text-xs text-muted">{t(group.label)}</legend>
            <div className="flex flex-wrap gap-1">{group.values.map(value => <button key={value} type="button" aria-pressed={draft[group.key] === value} className={`min-h-10 flex-1 px-2 text-xs font-semibold ${draft[group.key] === value ? "bg-action text-on-bright" : "bg-soft text-ink"}`} onClick={() => setDraft(current => ({ ...current, [group.key]: value }))}>{t(value)}</button>)}</div>
          </fieldset>)}
        <Button type="button" className="w-full rounded-none" onClick={() => { setPreferences(draft); setFilterOpen(false); }}>{t("Apply filters")}</Button>
        <button type="button" className="flex min-h-10 items-center justify-center gap-2 text-xs text-accent" onClick={() => { setDraft({ level: "All", focus: "All", days: "Any" }); }}><RotateCcw size={14} />{t("Reset")}</button>
      </div>
    </Dialog>}
    <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
      {visible.slice(0, libraryLimit).map(program => <button key={program.id} type="button" aria-label={`View program ${program.title}`}
        className="flex min-w-0 items-center gap-3 rounded-none bg-surface px-3 py-3 ring-1 ring-inset ring-line text-left transition-colors hover:bg-soft sm:px-4"
        onClick={() => onSelect(program.id)}>
        <span className="grid size-10 shrink-0 place-items-center bg-accent-soft text-xs font-semibold text-accent">
          <ActivityTypeIcon type={program.activityType ?? "GYM"} size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block wrap-anywhere text-sm font-semibold">{program.title}</strong>
          <span className="mt-1 block text-xs text-muted">
            {t(difficulty(program.level))} · {formatTrainingCount(locale, program.days.length, "daysPerWeek")}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
      </button>)}
    </div>
    {visible.length > 6 && <div className="mt-3 flex justify-center">
      <button type="button" aria-expanded={libraryLimit > 6}
        className="inline-flex min-h-11 items-center justify-center gap-1.5 px-4 text-sm font-semibold text-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent"
        onClick={() => setLibraryLimit(current => current >= visible.length ? 6 : current + 6)}>
        {libraryLimit >= visible.length ? t("Show less") : `${t("Show more")} (${visible.length - libraryLimit})`}
        <ChevronDown size={16} className={libraryLimit >= visible.length ? "rotate-180" : ""} aria-hidden="true" />
      </button>
    </div>}
    {!visible.length && <p className="text-sm text-muted">{t('No matching programs.')}</p>}
  </section>;
};
