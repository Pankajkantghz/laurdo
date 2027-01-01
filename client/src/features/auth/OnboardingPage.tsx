import { BackButton } from "../../components/common/BackButton";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useApi, type HomeEquipment, type OnboardingPreferences } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { LaurdoMark } from "../../components/common/LaurdoMark";
import type { TrainingPreferences } from "../workouts/programs/program-recommendations";
import { CM_PER_INCH, KG_PER_LB, metricMeasurement, validOptionalNumber } from "./onboarding-values";
import { legacyTraining, type OnboardingSetup, type SetupActivity } from "./onboarding-options";
import { createPersonalizedPlan, planWeekdays } from "./personalized-plan";
import { savePersonalizedPlan } from "./save-personalized-plan";

type Goal = OnboardingPreferences["goal"];
type Training = OnboardingPreferences["training"];
type Equipment = NonNullable<OnboardingPreferences["equipment"]>;
type RunningLevel = NonNullable<OnboardingPreferences["runningLevel"]>;
type Units = OnboardingPreferences["units"];
type Activity = "INACTIVE" | "LOW_ACTIVE" | "ACTIVE" | "VERY_ACTIVE" | "EXTREMELY_ACTIVE";
type Screen = "goal" | "units" | "about" | "activity" | "training" | "gym" | "running" | "days" | "review";
type TargetInput = {
  weightKg: number; heightCm: number; ageYears: number; sexAtBirth: "male" | "female";
  activityLevel: "sedentary" | "light" | "moderate" | "active" | "very_active"; goalType: "cut" | "maintain" | "bulk";
  unitSystem: "metric" | "imperial"; pregnantOrBreastfeeding: false; clinicalReview: false;
};
type TargetResult = { dailyCalorieTarget: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; warnings: string[] };

const goals: [Goal, string, string][] = [["muscle", "Build muscle", "Gain size and shape"], ["strength", "Get stronger", "Lift heavier over time"], ["lose", "Lose weight", "Burn fat, keep muscle"], ["fitness", "Get fitter", "More energy and stamina"], ["running", "Run further or faster", "Train for 5K up to a marathon"], ["maintain", "Stay healthy", "Keep my weight and stay active"], ["mobility", "Move better", "Flexibility and mobility"], ["habit", "Build a habit", "Train regularly, no pressure"]];
const trainingOptions: [SetupActivity, string, string][] = [["gym", "Gym", "Weights"], ["home", "Home workouts", "No gym needed"], ["running", "Running", "Road or treadmill"], ["walking", "Walking", "Steps and walks"], ["cycling", "Cycling", "Road or indoor"], ["hiking", "Hiking", "Trails and hills"], ["skating", "Skating", "Rinks and tracks"], ["rowing", "Rowing", "Water or machine"], ["swimming", "Swimming", "Pool or open water"], ["yoga", "Yoga", "Flexibility and calm"], ["sports", "Sports", "Cricket, football and more"], ["other", "Other", "Add your own"], ["nutrition", "Nutrition only", "I just want to track food"]];
const activities: [Activity, string, string][] = [["INACTIVE", "Mostly sitting", "Desk work or study · under 4,000 steps"], ["LOW_ACTIVE", "Lightly active", "Some walking · 4,000–7,000 steps"], ["ACTIVE", "Moderately active", "On your feet a lot · 7,000–10,000 steps"], ["VERY_ACTIVE", "Very active", "Physical job · over 10,000 steps"], ["EXTREMELY_ACTIVE", "Extremely active", "Heavy labour or athlete · over 15,000 steps"]];
const equipmentOptions: [Equipment, string][] = [["full", "Full gym"], ["barbell", "Barbell and rack"], ["dumbbells", "Dumbbells"], ["machines", "Machines only"], ["kettlebells", "Kettlebells"], ["bands", "Resistance bands"], ["pullup", "Pull-up bar"], ["none", "Bodyweight only"], ["home", "Home gym"]];
const homeEquipmentOptions: [HomeEquipment, string][] = [["dumbbells", "Dumbbells"], ["barbell", "Barbell and rack"], ["kettlebells", "Kettlebells"], ["bands", "Resistance bands"], ["pullup", "Pull-up bar"], ["bench", "Workout bench"], ["machines", "Machines"]];
const activityTargets = { INACTIVE: "sedentary", LOW_ACTIVE: "light", ACTIVE: "moderate", VERY_ACTIVE: "active", EXTREMELY_ACTIVE: "very_active" } as const;
const activityLabels = { muscle: "GAIN", strength: "MAINTAIN", lose: "LOSE", maintain: "MAINTAIN", fitness: "MAINTAIN", running: "MAINTAIN", mobility: "MAINTAIN", habit: "MAINTAIN" } as const;
const fieldClass = "min-h-11 w-full min-w-0 rounded-none bg-surface px-3 text-base text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent";
const actionClass = "min-h-12 w-full rounded-none bg-action px-4 font-semibold text-on-bright disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const number = (value: number) => Number(value.toFixed(2)).toLocaleString();

export const OnboardingPage = () => {
  const { api, user, setSession } = useApi();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const saved = user?.onboardingPreferences;
  const [screen, setScreen] = useState<Screen>("goal");
  const [goal, setGoal] = useState<Goal>(saved?.goal ?? "muscle");
  const [units, setUnits] = useState<Units>(saved?.units ?? { weight: "kg", height: "cm", distance: "km" });
  const [customUnits, setCustomUnits] = useState(Boolean(saved &&
    !(saved.units.weight === "kg" && saved.units.height === "cm" && saved.units.distance === "km") &&
    !(saved.units.weight === "lb" && saved.units.height === "ft" && saved.units.distance === "mi")));
  const [age, setAge] = useState(user?.age?.toString() ?? "");
  const [height, setHeight] = useState(user?.heightCm?.toString() ?? "");
  const initialInches = Math.round((user?.heightCm ?? 0) / CM_PER_INCH);
  const [feet, setFeet] = useState(saved?.units.height === "ft" && initialInches ? String(Math.floor(initialInches / 12)) : "");
  const [inches, setInches] = useState(saved?.units.height === "ft" && initialInches ? String(initialInches % 12) : "");
  const [weight, setWeight] = useState(user?.weightKg == null ? "" : String(Number((user.weightKg / (saved?.units.weight === "lb" ? KG_PER_LB : 1)).toFixed(2))));
  const [sex, setSex] = useState<"" | "MALE" | "FEMALE">(user?.nutritionSex === "MALE" ? "MALE" : user?.nutritionSex === "FEMALE" ? "FEMALE" : "");
  const [confirmed, setConfirmed] = useState(false);
  const [activity, setActivity] = useState<Activity>(activities.some(([key]) => key === user?.activityLevel) ? user!.activityLevel as Activity : "ACTIVE");
  const [setup, setSetup] = useState<OnboardingSetup>(() => ({
    energy: "kcal", weekStart: "monday", food: "none", areas: [], sessionMinutes: 60, trainingStyle: "auto",
    runFrequency: "1-2", race: "none", runSurface: "road", time: "varies", reminder: "none", missedDay: "ask",
    activities: saved?.setup?.activities ?? (saved?.training === "both" || !saved ? ["gym", "running"] : saved.training === "nutrition" ? ["nutrition"] : saved.training === "activities" ? ["other"] : [saved.training]),
    days: [0, 2, 4, 1, 3, 5, 6].slice(0, saved?.trainingDays ?? 3).sort((a, b) => a - b), ...saved?.setup,
  }));
  const updateSetup = (patch: Partial<OnboardingSetup>) => setSetup(current => ({ ...current, ...patch }));
  const selectedActivities = setup.activities ?? [];
  const training: Training = legacyTraining(selectedActivities);
  const [targetWeight, setTargetWeight] = useState(user?.targetWeightKg == null ? "" : String(Number((user.targetWeightKg / (saved?.units.weight === "lb" ? KG_PER_LB : 1)).toFixed(2))));
  const [experience, setExperience] = useState<TrainingPreferences["experience"]>(user?.trainingPreferences?.experience ?? "INTERMEDIATE");
  const [equipment, setEquipment] = useState<Equipment>(saved?.equipment ?? "full");
  const [homeEquipment, setHomeEquipment] = useState<HomeEquipment[]>(saved?.homeEquipment ?? []);
  const [runningLevel, setRunningLevel] = useState<RunningLevel>(saved?.runningLevel ?? "5");
  const days = setup.days?.length ?? 0;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveProgram, setSaveProgram] = useState(true);
  const savedProgramId = useRef<string | undefined>(undefined);
  const [target, setTarget] = useState<{ input: TargetInput; result: TargetResult } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const gym = selectedActivities.includes("gym");
  const home = selectedActivities.includes("home");
  const usesHomePlan = (!gym && home) || (gym && ["home", "none", "kettlebells", "bands", "pullup"].includes(equipment));
  const selectedHomeEquipment: HomeEquipment[] = home || (gym && equipment === "home") ? homeEquipment :
    gym && (equipment === "kettlebells" || equipment === "bands" || equipment === "pullup") ? [equipment] : [];
  const personalizedPlan = createPersonalizedPlan({ goal, equipment, homeEquipment: selectedHomeEquipment, runningLevel, setup, experience });
  const running = selectedActivities.includes("running");
  const flow: Screen[] = ["goal", "units", "about", "activity", "training", ...(gym || home ? ["gym" as const] : []), ...(running ? ["running" as const] : []), ...(training !== "nutrition" ? ["days" as const] : []), "review"];
  const index = flow.indexOf(screen);
  const step = screen === "goal" ? 1 : screen === "units" ? 2 : screen === "about" ? 3 : screen === "activity" ? 4 : ["training", "gym", "running"].includes(screen) ? 5 : 6;
  const heightCm = units.height === "cm" ? metricMeasurement(height, 1) :
    feet || inches ? metricMeasurement(String(Number(feet || 0) * 12 + Number(inches || 0)), CM_PER_INCH) : null;
  const weightKg = metricMeasurement(weight, units.weight === "kg" ? 1 : KG_PER_LB);
  const ageYears = age.trim() ? Number(age) : null;
  const targetInput = (): TargetInput | null => {
    if (!confirmed || !sex || ageYears === null || ageYears < 19 || !heightCm || !weightKg ||
      !validOptionalNumber(heightCm, 50, 260) || !validOptionalNumber(weightKg, 20, 400)) return null;
    return { weightKg, heightCm, ageYears, sexAtBirth: sex === "MALE" ? "male" : "female",
      activityLevel: activityTargets[activity], goalType: goal === "lose" ? "cut" : goal === "muscle" ? "bulk" : "maintain",
      unitSystem: units.weight === "lb" ? "imperial" : "metric", pregnantOrBreastfeeding: false, clinicalReview: false };
  };
  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus(); }, [screen]);
  useEffect(() => {
    if (screen !== "review") return;
    let active = true;
    const input = targetInput();
    setTarget(null);
    if (!input) { setPreviewLoading(false); return; }
    setPreviewLoading(true);
    api.request<{ data: TargetResult }>("/targets/calculate", { method: "POST", body: JSON.stringify(input) })
      .then(({ data }) => { if (active) setTarget({ input, result: data }); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : t("Could not calculate targets.")); })
      .finally(() => { if (active) setPreviewLoading(false); });
    return () => { active = false; };
    // Answers are stable while the review screen is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, api]);
  const go = (next: Screen) => { setError(""); setScreen(next); };
  const back = () => { if (index > 0) go(flow[index - 1]); else navigate("/"); };
  const changeUnits = (next: Units) => {
    const kg = weightKg;
    if (next.weight !== units.weight && kg !== null && Number.isFinite(kg)) setWeight(String(Number((kg / (next.weight === "kg" ? 1 : KG_PER_LB)).toFixed(2))));
    const targetKg = metricMeasurement(targetWeight, units.weight === "kg" ? 1 : KG_PER_LB);
    if (next.weight !== units.weight && targetKg !== null && Number.isFinite(targetKg)) setTargetWeight(String(Number((targetKg / (next.weight === "kg" ? 1 : KG_PER_LB)).toFixed(2))));
    if (next.height !== units.height && heightCm !== null && Number.isFinite(heightCm)) {
      if (next.height === "ft") {
        const total = Math.round(heightCm / CM_PER_INCH);
        setFeet(String(Math.floor(total / 12))); setInches(String(total % 12));
      } else setHeight(String(heightCm));
    }
    setUnits(next);
  };
  const next = (event: FormEvent) => {
    event.preventDefault();
    if (screen === "about") {
      if (!validOptionalNumber(ageYears, 1, 120, true) || !validOptionalNumber(heightCm, 50, 260) ||
        !validOptionalNumber(weightKg, 20, 400) || !validOptionalNumber(metricMeasurement(targetWeight, units.weight === "kg" ? 1 : KG_PER_LB), 20, 400) || (units.height === "ft" && (Number(inches) < 0 || Number(inches) >= 12 || (feet !== "" && !Number.isInteger(Number(feet)))))) {
        setError(t("Check your age, height and weight.")); return;
      }
    }
    if (screen === "training" && !selectedActivities.length) { setError(t("Choose at least one activity.")); return; }
    if (screen === "days" && !days) { setError(t("Choose at least one training day.")); return; }
    if (index < flow.length - 1) go(flow[index + 1]);
  };
  const finish = async (editTargets = false) => {
    if (!user || busy || previewLoading) return;
    setBusy(true); setError("");
    try {
      const onboardingPreferences: OnboardingPreferences = { completed: true, goal, units, training, trainingDays: Math.max(1, days), setup,
        ...(gym ? { equipment } : home ? { equipment: "home" as const } : {}),
        ...(home || (gym && equipment === "home") ? { homeEquipment } : {}), ...(running ? { runningLevel } : {}) };
      const workoutType = usesHomePlan ? "HOME" : gym ? "GYM" : undefined;
      const trainingPreferences: TrainingPreferences | undefined = workoutType ? {
        goal: goal === "muscle" ? "MUSCLE" : goal === "strength" ? "STRENGTH" : goal === "habit" ? "CONSISTENCY" : "FITNESS", experience, workoutType,
      } : undefined;
      const { data } = await api.request<{ data: NonNullable<typeof user> }>("/auth/me", { method: "PATCH", body: JSON.stringify({
        name: user.name, avatarId: user.avatarId ?? "AVATAR_01", age: ageYears, heightCm, weightKg,
        targetWeightKg: metricMeasurement(targetWeight, units.weight === "kg" ? 1 : KG_PER_LB),
        nutritionGoal: activityLabels[goal], nutritionSex: sex || null, activityLevel: activity,
        onboardingPreferences, ...(trainingPreferences ? { trainingPreferences } : {}), dailyStepGoal: user.dailyStepGoal ?? 8000,
      }) });
      if (target) await api.request("/targets", { method: "POST", body: JSON.stringify(target.input) });
      if (saveProgram && personalizedPlan) savedProgramId.current = await savePersonalizedPlan(api, personalizedPlan, savedProgramId.current);
      setSession(data);
      navigate(editTargets ? "/nutrition/planner" : "/", { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : t("Could not finish setup. Try again.")); }
    finally { setBusy(false); }
  };
  const cards = <T extends string,>(options: [T, string, string][], selected: (key: T) => boolean, select: (key: T) => void, grid = false) =>
    <div className={`grid gap-2 ${grid ? "grid-cols-2" : ""}`}>{options.map(([key, label, description]) => <button key={key} type="button" aria-pressed={selected(key)}
      onClick={() => select(key)} className={`flex min-h-13 items-center justify-between gap-2 px-3.5 py-2.5 text-left ${selected(key) ? "bg-action text-on-bright" : "bg-surface text-ink"} focus-visible:outline-2 focus-visible:outline-accent`}>
      <span><strong className="block text-sm">{t(label)}</strong><span className={`mt-0.5 block text-xs ${selected(key) ? "text-on-bright" : "text-muted"}`}>{t(description)}</span></span>
      {!grid && selected(key) && <Check size={17} className="shrink-0" aria-hidden="true" />}</button>)}</div>;
  const segments = <T extends string | number,>(options: readonly (readonly [T, string])[], value: T | undefined, select: (key: T) => void, columns: string) =>
    <div className={`grid gap-2 ${columns}`}>{options.map(([key, label]) => <button key={key} type="button" aria-pressed={key === value} onClick={() => select(key)}
      className={`min-h-11 px-1 text-xs font-semibold ${key === value ? "bg-action text-on-bright" : "bg-surface text-ink"} focus-visible:outline-2 focus-visible:outline-accent`}>{t(label)}</button>)}</div>;
  const toggleActivity = (key: SetupActivity) => {
    const next = selectedActivities.includes(key) ? selectedActivities.filter(item => item !== key) : key === "nutrition" ? [key] : [...selectedActivities.filter(item => item !== "nutrition"), key];
    updateSetup({ activities: next });
  };
  const titles: Record<Screen, string> = { goal: "What do you want most?", units: "How do you measure?", about: "Tell us about you",
    activity: "What is a normal day like?", training: "What do you like to do?", gym: home && !gym ? "Your home setup" : "How do you train at the gym?",
    running: "How far can you run today?", days: "Which days can you train?", review: "Review your plan" };
  const subtitles: Record<Screen, string> = { goal: "Pick one. Your plan is built around it.", units: "You can change this later in settings.",
    about: "Used only to estimate your calories. You can skip this.",
    activity: "Do not count the workouts you plan to add.", training: "Pick all you enjoy. We only ask about these.",
    gym: "So exercises match your level and equipment.", running: "Without stopping, at an easy pace.",
    days: "Pick your real days. Rest days matter too.", review: "Suggested from your answers. You can edit everything later." };
  return <main className="onboarding-screen min-h-dvh bg-canvas px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] text-ink">
    <div className="mx-auto flex min-h-[calc(100dvh-32px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-lg flex-col">
      {screen === "review" ? <div className="mb-5 inline-flex items-center gap-2 text-[28px] font-[850] leading-none tracking-[-.07em] text-accent max-[800px]:text-[26px] max-[480px]:text-[22px]">
        <LaurdoMark className="size-9 max-[800px]:size-8 max-[480px]:size-6" /> laurdo
      </div> :
        <header className="mb-4 flex min-h-12 items-center gap-3">
          <BackButton onClick={back} />
          <div role="progressbar" aria-label={t("Setup progress")} aria-valuemin={1} aria-valuemax={6} aria-valuenow={step} className="flex flex-1 gap-1">
            {Array.from({ length: 6 }, (_, i) => <span key={i} className={`h-1 flex-1 ${i < step ? "bg-action" : "bg-soft"}`} />)}
          </div>
          {(screen === "about" || screen === "gym" || screen === "running" || screen === "activity") &&
            <button type="button" onClick={() => {
              if (screen === "about") { setAge(""); setHeight(""); setFeet(""); setInches(""); setWeight(""); setTargetWeight(""); setSex(""); setConfirmed(false); updateSetup({ areas: [], food: "none" }); }
              go(flow[index + 1]);
            }} className="min-h-11 px-2 text-sm font-semibold text-accent">{t("Skip")}</button>}
        </header>}
      {screen !== "review" && <p className="mb-1 text-xs font-semibold text-accent">{t("Step")} {step} {t("of")} 6</p>}
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold leading-tight outline-none">{t(titles[screen])}</h1>
      <p className="mt-1.5 mb-4 text-sm text-muted">{t(subtitles[screen])}</p>
      {screen === "review" ? <>
        <div className="grid gap-2.5">
          {previewLoading ? <p role="status">{t("Calculating targets…")}</p> : target ?
            <section className="bg-action p-4 text-on-bright"><p className="text-sm">{t("Daily calories")}</p>
              <strong className="block text-3xl">{number(target.result.dailyCalorieTarget)} kcal</strong>
              <p className="mt-1 text-sm">{t("Protein")} {number(target.result.proteinG)} g · {t("Carbs")} {number(target.result.carbsG)} g · {t("Fat")} {number(target.result.fatG)} g</p>
              {target.result.warnings.map(w => <p key={w} className="mt-2 text-xs">{w}</p>)}</section> :
            <section className="bg-surface p-4"><h2 className="font-semibold">{t("Nutrition targets")}</h2><p className="mt-1 text-sm text-muted">{t("Set targets later in the calorie and macro planner.")}</p></section>}
          {personalizedPlan && <section className="grid gap-2 bg-surface p-4">
            <h2 className="text-lg font-bold">{t("My starting program")}</h2>
            <p className="text-sm text-muted">{t("Your first week is based on your activities, equipment and available days. You can edit it in My programs.")}</p>
            {personalizedPlan.sessions.map((session, index) => <details key={`${session.weekday}-${index}`} className="bg-canvas px-3 py-2">
              <summary className="cursor-pointer py-1 text-sm font-semibold">{t(planWeekdays[session.weekday])} · {t(session.title)}</summary>
              {session.day && <ul className="mt-2 grid gap-1 text-xs">{session.day.exercises.map((exercise, i) => <li key={i}>{exercise.name} · {exercise.sets} × {exercise.reps} {exercise.unit ?? t("reps")}</li>)}</ul>}
              <p className="mt-2 whitespace-pre-line text-xs text-muted">{session.notes}</p>
            </details>)}
            {personalizedPlan.alternates.length > 0 && <p className="text-xs text-muted">{t("Alternate with these activities on future weeks")}: {personalizedPlan.alternates.join(", ")}</p>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={saveProgram} onChange={e => setSaveProgram(e.target.checked)} className="size-4 accent-action" />{t("Save to My programs")}</label>
          </section>}
          <section className="bg-surface p-4"><p className="text-xs text-muted">{t("Daily step goal")}</p><h2 className="font-bold">{number(user?.dailyStepGoal ?? 8000)} {t("steps")}</h2></section>
        </div>
        <div className="mt-auto grid gap-2 pt-6">
          <button disabled={busy || previewLoading} onClick={() => void finish()} className={actionClass}>{busy ? t("Saving…") : t("Start using Laurdo")}</button>
          <button disabled={busy || previewLoading} onClick={() => void finish(true)} className="min-h-12 bg-surface font-semibold text-accent">{t("Edit targets")}</button>
          <button disabled={busy} onClick={back} className="min-h-10 text-sm text-muted">{t("Back")}</button>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </> : <form onSubmit={next} noValidate className="flex flex-1 flex-col">
        <div className={screen === "about" ? "flex flex-1 flex-col gap-3" : "grid gap-3"}>
          {screen === "goal" && cards(goals, key => goal === key, setGoal)}
          {screen === "units" && <>
            {cards([["metric", "Metric", "kg · cm · km"], ["imperial", "Imperial", "lb · ft/in · miles"], ["custom", "Mix them", "Choose weight, height and distance one by one"]], key => key === (customUnits ? "custom" : units.weight === "lb" && units.height === "ft" && units.distance === "mi" ? "imperial" : units.weight === "kg" && units.height === "cm" && units.distance === "km" ? "metric" : "custom"), value => {
              setCustomUnits(value === "custom");
              if (value === "metric") changeUnits({ weight: "kg", height: "cm", distance: "km" });
              if (value === "imperial") changeUnits({ weight: "lb", height: "ft", distance: "mi" });
            })}
            {customUnits && <div className="grid gap-3">{(["weight", "height", "distance"] as const).map(key => <label key={key} className="grid gap-1 text-xs text-muted">{t(key)}
              <select className={fieldClass} value={units[key]} onChange={e => changeUnits({ ...units, [key]: e.target.value })}>
                {(key === "weight" ? ["kg", "lb"] : key === "height" ? ["cm", "ft"] : ["km", "mi"]).map(unit => <option key={unit}>{unit}</option>)}
              </select></label>)}</div>}
            <p className="border-l-2 border-action bg-surface px-3 py-2 text-xs text-muted">{t("Example")} · {units.weight === "kg" ? "66 kg" : "145.5 lb"} · {units.height === "cm" ? "170 cm" : "5 ft 7 in"} · {units.distance === "km" ? "5 km" : "3.1 mi"}</p>
            <p className="text-xs text-muted">{t("Energy")}</p>
            {segments([["kcal", "kcal"], ["kJ", "kJ"]], setup.energy, energy => updateSetup({ energy }), "grid-cols-2")}
            <p className="text-xs text-muted">{t("Week starts on")}</p>
            {segments([["monday", "Monday"], ["sunday", "Sunday"], ["saturday", "Saturday"]], setup.weekStart, weekStart => updateSetup({ weekStart }), "grid-cols-3")}
          </>}
          {screen === "about" && <>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-xs text-muted">{t("Age")}<input className={fieldClass} type="number" inputMode="numeric" value={age} onChange={e => setAge(e.target.value)} /></label>
              {units.height === "cm" ? <label className="grid gap-1 text-xs text-muted">{t("Height")} (cm)<input className={fieldClass} type="number" inputMode="decimal" value={height} onChange={e => setHeight(e.target.value)} /></label> :
                <div className="grid grid-cols-2 gap-1"><label className="grid gap-1 text-xs text-muted">ft<input className={fieldClass} type="number" value={feet} onChange={e => setFeet(e.target.value)} /></label><label className="grid gap-1 text-xs text-muted">in<input className={fieldClass} type="number" value={inches} onChange={e => setInches(e.target.value)} /></label></div>}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-xs text-muted">{t("Weight now")} ({units.weight})<input className={fieldClass} type="number" inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} /></label>
              <label className="grid gap-1 text-xs text-muted">{t("Target weight (optional)")} ({units.weight})<input className={fieldClass} type="number" inputMode="decimal" value={targetWeight} onChange={e => setTargetWeight(e.target.value)} /></label>
            </div>
            <div><p className="mb-2 text-xs text-muted">{t("Sex for calorie estimation (optional)")}</p>
              <div className="grid grid-cols-3 gap-2">{([["FEMALE", "Female"], ["MALE", "Male"], ["", "Prefer not to say"]] as const).map(([v, label]) =>
                <button key={v} type="button" aria-pressed={sex === v} onClick={() => { setSex(v); setConfirmed(false); }} className={`min-h-12 px-1 text-xs font-semibold ${sex === v ? "bg-action text-on-bright" : "bg-surface"}`}>{t(label)}</button>)}</div></div>
            <div className="grid gap-2"><p className="text-xs text-muted">{t("Any area to be careful with? (optional)")}</p>
              <div className="grid grid-cols-4 gap-1.5">{([["none", "None"], ["knee", "Knee"], ["lowerBack", "Lower back"], ["shoulder", "Shoulder"], ["neck", "Neck"], ["ankle", "Ankle"], ["wrist", "Wrist"], ["other", "Other"]] as const).map(([key, label]) => {
                const selected = key === "none" ? !setup.areas?.length : setup.areas?.includes(key);
                return <button key={key} type="button" aria-pressed={selected} className={`min-h-11 px-1 text-xs font-semibold ${selected ? "bg-action text-on-bright" : "bg-surface"}`}
                  onClick={() => updateSetup({ areas: key === "none" ? [] : selected ? setup.areas?.filter(item => item !== key) : [...(setup.areas ?? []), key] })}>{t(label)}</button>;
              })}</div></div>
            <p className="text-xs text-muted">{t("Food preference (optional)")}</p>
            {segments([["none", "No preference"], ["vegetarian", "Vegetarian"], ["eggetarian", "Eggetarian"], ["vegan", "Vegan"]], setup.food, food => updateSetup({ food }), "grid-cols-2")}
            <label className="flex items-start gap-2 bg-surface p-3 text-xs"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-action" />
              {t("I am at least 19, am not pregnant or breastfeeding, and do not need clinical guidance for nutrition targets.")}</label>
          </>}
          {screen === "activity" && <>
            {cards(activities, key => key === activity, setActivity)}
            <p className="text-xs text-muted">{t("Usual sleep (optional)")}</p>
            {segments([["under6", "Under 6 h"], ["6-7", "6–7 h"], ["7-8", "7–8 h"], ["8plus", "8 h+"]], setup.sleep, sleep => updateSetup({ sleep: setup.sleep === sleep ? undefined : sleep }), "grid-cols-4")}
          </>}
          {screen === "training" && <>
            {cards(trainingOptions.filter(([key]) => key !== "nutrition"), key => selectedActivities.includes(key), toggleActivity, true)}
            {cards(trainingOptions.filter(([key]) => key === "nutrition"), key => selectedActivities.includes(key), toggleActivity)}
            {selectedActivities.includes("other") && <label className="grid gap-1 text-xs text-muted">{t("Activity name (optional)")}<input className={fieldClass} maxLength={80} value={setup.otherActivity ?? ""} onChange={e => updateSetup({ otherActivity: e.target.value })} /></label>}
          </>}
          {screen === "gym" && <>
            <p className="text-xs text-muted">{t("How long have you lifted?")}</p>
            {segments([["BEGINNER", "Under 6 months"], ["INTERMEDIATE", "6–24 months"], ["ADVANCED", "2+ years"]], experience, setExperience, "grid-cols-3")}
            {gym && <><p className="text-xs text-muted">{t("What can you use?")}</p>
              <div className="grid grid-cols-2 gap-2">{equipmentOptions.map(([key, label]) => <button key={key} type="button" aria-pressed={equipment === key} onClick={() => setEquipment(key)}
                className={`min-h-12 px-3 text-left text-sm font-semibold ${equipment === key ? "bg-action text-on-bright" : "bg-surface"}`}>{t(label)}</button>)}</div></>}
            {(home || (gym && equipment === "home")) && <div className="grid gap-2 bg-surface p-3">
              <p className="text-sm font-semibold">{t("Home gym equipment")}</p>
              <p className="text-xs text-muted">{t("Select all you have, or leave empty for bodyweight workouts.")}</p>
              {homeEquipmentOptions.map(([key, label]) => <label key={key} className="flex min-h-11 items-center gap-3 bg-canvas px-3 text-sm">
                <input type="checkbox" className="size-4 accent-action" checked={homeEquipment.includes(key)} onChange={e => {
                  const checked = e.target.checked;
                  setHomeEquipment(current => checked ? [...current, key] : current.filter(item => item !== key));
                }} />{t(label)}</label>)}
            </div>}
            <p className="text-xs text-muted">{t("Time for one session")}</p>
            {segments([[30, "30 min"], [45, "45 min"], [60, "60 min"], [90, "90 min"], [120, "2 h"]], setup.sessionMinutes, sessionMinutes => updateSetup({ sessionMinutes }), "grid-cols-5")}
            <p className="text-xs text-muted">{t("Training style (optional)")}</p>
            {segments([["full", "Full body"], ["upperLower", "Upper / Lower"], ["ppl", "Push Pull Legs"], ["auto", "Let Laurdo choose"]], setup.trainingStyle, trainingStyle => updateSetup({ trainingStyle }), "grid-cols-2")}
          </>}
          {screen === "running" && <>
            {cards(([ ["new", "New to running", units.distance === "km" ? "Less than 1 km" : "Less than 0.6 mi"],
              ["2-3", units.distance === "km" ? "2–3 km" : "1–2 mi", "About 20 minutes"], ["5", units.distance === "km" ? "5 km" : "3 mi", "About 35 minutes"],
              ["10", units.distance === "km" ? "10 km or more" : "6 mi or more", "An hour or longer"], ["half", "Half marathon or more", units.distance === "km" ? "21 km and above" : "13.1 mi and above"] ] as [RunningLevel, string, string][]), key => key === runningLevel, setRunningLevel)}
            <p className="text-xs text-muted">{t("Runs per week now")}</p>
            {segments([["0", "0"], ["1-2", "1–2"], ["3-4", "3–4"], ["5plus", "5+"]], setup.runFrequency, runFrequency => updateSetup({ runFrequency }), "grid-cols-4")}
            <p className="text-xs text-muted">{t("Training for a race? (optional)")}</p>
            {segments([["none", "No"], ["5k", "5K"], ["10k", "10K"], ["21k", "21K"], ["42k", "42K"], ["trail", "Trail"]], setup.race, race => updateSetup({ race }), "grid-cols-6")}
            <p className="text-xs text-muted">{t("Where do you run?")}</p>
            {segments([["road", "Road"], ["trail", "Trail"], ["treadmill", "Treadmill"], ["track", "Track"]], setup.runSurface, runSurface => updateSetup({ runSurface }), "grid-cols-4")}
          </>}
          {screen === "days" && <>
            <div className="grid grid-cols-7 gap-1">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => {
              const selected = setup.days?.includes(index) ?? false;
              return <button type="button" key={day} aria-pressed={selected} onClick={() => updateSetup({ days: selected ? setup.days?.filter(d => d !== index) : [...(setup.days ?? []), index].sort() })}
                className={`min-h-12 text-xs font-semibold ${selected ? "bg-action text-on-bright" : "bg-surface"}`}>{t(day)}</button>;
            })}</div>
            <p className="text-center text-sm font-semibold">{days} {t("days per week")} · {7 - days} {t("rest days")}</p>
            <p className="text-xs text-muted">{t("When do you usually train?")}</p>
            {segments([["morning", "Morning"], ["noon", "Noon"], ["evening", "Evening"], ["night", "Night"], ["varies", "It varies"]], setup.time, time => updateSetup({ time }), "grid-cols-5")}
            <p className="text-xs text-muted">{t("Reminder preference")}</p>
            {segments([["hour", "1 h before"], ["morning", "In the morning"], ["none", "No reminder"]], setup.reminder, reminder => updateSetup({ reminder }), "grid-cols-3")}
            <p className="text-xs text-muted">{t("If you miss a day")}</p>
            {segments([["move", "Move it"], ["skip", "Skip it"], ["ask", "Ask me"]], setup.missedDay, missedDay => updateSetup({ missedDay }), "grid-cols-3")}
          </>}
        </div>
        <div className="mt-auto pt-6">{error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
          <button type="submit" className={actionClass}>{t(flow[index + 1] === "review" ? "See my plan" : "Continue")}</button></div>
      </form>}
    </div>
  </main>;
};
