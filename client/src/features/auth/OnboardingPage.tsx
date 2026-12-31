import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useApi, type OnboardingPreferences } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { LaurdoMark } from "../../components/common/LaurdoMark";
import { recommendedPrograms, type TrainingPreferences } from "../workouts/programs/program-recommendations";
import { CM_PER_INCH, KG_PER_LB, metricMeasurement, validOptionalNumber } from "./onboarding-values";

type Goal = OnboardingPreferences["goal"];
type Training = OnboardingPreferences["training"];
type Equipment = NonNullable<OnboardingPreferences["equipment"]>;
type RunningLevel = NonNullable<OnboardingPreferences["runningLevel"]>;
type Units = OnboardingPreferences["units"];
type Activity = "INACTIVE" | "LOW_ACTIVE" | "ACTIVE" | "VERY_ACTIVE";
type Screen = "goal" | "units" | "about" | "activity" | "training" | "gym" | "running" | "days" | "review";
type TargetInput = {
  weightKg: number; heightCm: number; ageYears: number; sexAtBirth: "male" | "female";
  activityLevel: "sedentary" | "light" | "moderate" | "active"; goalType: "cut" | "maintain" | "bulk";
  unitSystem: "metric" | "imperial"; pregnantOrBreastfeeding: false; clinicalReview: false;
};
type TargetResult = { dailyCalorieTarget: number; proteinG: number; carbsG: number; fatG: number; fiberG: number; warnings: string[] };

const goals: [Goal, string][] = [["muscle", "Build muscle"], ["lose", "Lose weight"], ["maintain", "Maintain weight"], ["fitness", "Improve fitness"], ["running", "Improve running"]];
const trainingOptions: [Training, string][] = [["gym", "Gym"], ["running", "Running"], ["both", "Both"], ["home", "Home workouts"], ["nutrition", "Nutrition only"]];
const activities: [Activity, string][] = [["INACTIVE", "Mostly sitting"], ["LOW_ACTIVE", "Lightly active"], ["ACTIVE", "Moderately active"], ["VERY_ACTIVE", "Very active"]];
const equipmentOptions: [Equipment, string][] = [["full", "Full gym"], ["barbell", "Barbell and rack"], ["dumbbells", "Dumbbells"], ["machines", "Machines only"]];
const runningOptions: [RunningLevel, string][] = [["new", "New to running"], ["2-3", "I can run 2–3 km"], ["5", "I can run 5 km"], ["10", "I can run 10 km or more"]];
const activityTargets = { INACTIVE: "sedentary", LOW_ACTIVE: "light", ACTIVE: "moderate", VERY_ACTIVE: "active" } as const;
const activityLabels = { muscle: "GAIN", lose: "LOSE", maintain: "MAINTAIN", fitness: "MAINTAIN", running: "MAINTAIN" } as const;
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
  const [activity, setActivity] = useState<Activity>("ACTIVE");
  const [training, setTraining] = useState<Training>(saved?.training ?? "both");
  const [experience, setExperience] = useState<TrainingPreferences["experience"]>(user?.trainingPreferences?.experience ?? "INTERMEDIATE");
  const [equipment, setEquipment] = useState<Equipment>(saved?.equipment ?? "full");
  const [runningLevel, setRunningLevel] = useState<RunningLevel>(saved?.runningLevel ?? "5");
  const [days, setDays] = useState(saved?.trainingDays ?? 3);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<{ input: TargetInput; result: TargetResult } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const gym = training === "gym" || training === "both";
  const running = training === "running" || training === "both";
  const flow: Screen[] = ["goal", "units", "about", "activity", "training", ...(gym ? ["gym" as const] : []), ...(running ? ["running" as const] : []), "days", "review"];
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
        !validOptionalNumber(weightKg, 20, 400) || (units.height === "ft" && (Number(inches) < 0 || Number(inches) >= 12 || (feet !== "" && !Number.isInteger(Number(feet)))))) {
        setError(t("Check your age, height and weight.")); return;
      }
    }
    if (index < flow.length - 1) go(flow[index + 1]);
  };
  const finish = async (editTargets = false) => {
    if (!user || busy || previewLoading) return;
    setBusy(true); setError("");
    try {
      const onboardingPreferences: OnboardingPreferences = { completed: true, goal, units, training, trainingDays: days,
        ...(gym ? { equipment } : {}), ...(running ? { runningLevel } : {}) };
      const workoutType = gym ? "GYM" : training === "home" ? "HOME" : undefined;
      const trainingPreferences: TrainingPreferences | undefined = workoutType ? {
        goal: goal === "muscle" ? "MUSCLE" : "FITNESS", experience, workoutType,
      } : undefined;
      const { data } = await api.request<{ data: NonNullable<typeof user> }>("/auth/me", { method: "PATCH", body: JSON.stringify({
        name: user.name, avatarId: user.avatarId ?? "AVATAR_01", age: ageYears, heightCm, weightKg,
        nutritionGoal: activityLabels[goal], nutritionSex: sex || null, activityLevel: activity,
        onboardingPreferences, ...(trainingPreferences ? { trainingPreferences } : {}), dailyStepGoal: user.dailyStepGoal ?? 8000,
      }) });
      setSession(data);
      if (target) await api.request("/targets", { method: "POST", body: JSON.stringify(target.input) });
      navigate(editTargets ? "/nutrition/planner" : "/", { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : t("Could not finish setup. Try again.")); }
    finally { setBusy(false); }
  };
  const choice = <T extends string,>(options: [T, string][], value: T, set: (value: T) => void) =>
    <div className="grid gap-2">{options.map(([key, label]) => <button key={key} type="button" aria-pressed={value === key}
      onClick={() => set(key)} className={`flex min-h-13 items-center justify-between gap-3 rounded-none px-3.5 text-left text-sm font-semibold ${value === key ? "bg-action text-on-bright" : "bg-surface text-ink"} focus-visible:outline-2 focus-visible:outline-accent`}>
      {t(label)}{value === key && <Check size={17} aria-hidden="true" />}</button>)}</div>;
  const titles: Record<Screen, string> = { goal: "What’s your main goal?", units: "Which units do you use?", about: "About you",
    activity: "How active are you?", training: "What do you want to train?", gym: "Your gym setup",
    running: "Your running level", days: "How many days can you train?", review: "Review your plan" };
  const subtitles: Record<Screen, string> = { goal: "Pick one. You can change it later.", units: "Used for your weight, height and distances.",
    about: "Used to estimate calories. Skip anything you’d rather not share.",
    activity: "Think about a normal week, without workouts you plan to add.", training: "We’ll only ask what matters for your choice.",
    gym: "Choose your experience and available equipment.", running: "Choose the distance that feels comfortable today.",
    days: "Choose 1–7 days per week.", review: "Suggested from your answers. You can edit everything later." };
  const program = (gym || training === "home") ? recommendedPrograms({ goal: goal === "muscle" ? "MUSCLE" : "FITNESS",
    experience, workoutType: training === "home" ? "HOME" : "GYM" })[0] : undefined;
  const runSuggestions: Record<RunningLevel, string> = { new: "Walk and run intervals", "2-3": "Easy short runs and walk intervals", "5": "Easy run and interval run", "10": "Easy, tempo and long runs" };
  const runDays = training === "both" ? Math.max(1, Math.floor(days / 2)) : days;
  return <main className="onboarding-screen min-h-dvh bg-canvas px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(16px,env(safe-area-inset-bottom))] text-ink">
    <div className="mx-auto flex min-h-[calc(100dvh-32px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-lg flex-col">
      {screen === "review" ? <div className="mb-5 inline-flex items-center gap-2 text-[28px] font-[850] leading-none tracking-[-.07em] text-accent max-[800px]:text-[26px] max-[480px]:text-[22px]">
        <LaurdoMark className="size-9 max-[800px]:size-8 max-[480px]:size-6" /> laurdo
      </div> :
        <header className="mb-4 flex min-h-12 items-center gap-3">
          <button type="button" onClick={back} aria-label={t("Back")} className="grid size-11 shrink-0 place-items-center bg-surface"><ArrowLeft size={17} /></button>
          <div role="progressbar" aria-label={t("Setup progress")} aria-valuemin={1} aria-valuemax={6} aria-valuenow={step} className="flex flex-1 gap-1">
            {Array.from({ length: 6 }, (_, i) => <span key={i} className={`h-1 flex-1 ${i < step ? "bg-action" : "bg-soft"}`} />)}
          </div>
          {(screen === "about" || screen === "gym" || screen === "running" || screen === "activity") &&
            <button type="button" onClick={() => {
              if (screen === "about") { setAge(""); setHeight(""); setFeet(""); setInches(""); setWeight(""); setSex(""); setConfirmed(false); }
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
          {program && <section className="bg-surface p-4"><p className="text-xs text-muted">{t("Gym plan")} · {program.days.length} {t("sessions")}</p>
            <h2 className="font-bold">{program.title}</h2><p className="mt-1 text-sm text-muted">{program.days.map(day => day.title).join(" · ")}</p></section>}
          {running && <section className="bg-surface p-4"><p className="text-xs text-muted">{t("Running")} · {runDays} {t("days suggested")}</p>
            <h2 className="font-bold">{runDays ? t(runSuggestions[runningLevel]) : t("Add a run when ready")}</h2></section>}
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
          {screen === "goal" && choice(goals, goal, setGoal)}
          {screen === "units" && <>
            {choice([["metric", "Metric — kg, cm, km"], ["imperial", "Imperial — lb, ft/in, miles"], ["custom", "Custom"]], customUnits ? "custom" : units.weight === "lb" && units.height === "ft" && units.distance === "mi" ? "imperial" : units.weight === "kg" && units.height === "cm" && units.distance === "km" ? "metric" : "custom", value => {
              setCustomUnits(value === "custom");
              if (value === "metric") changeUnits({ weight: "kg", height: "cm", distance: "km" });
              if (value === "imperial") changeUnits({ weight: "lb", height: "ft", distance: "mi" });
            })}
            {customUnits && <div className="grid gap-3">{(["weight", "height", "distance"] as const).map(key => <label key={key} className="grid gap-1 text-xs text-muted">{t(key)}
              <select className={fieldClass} value={units[key]} onChange={e => changeUnits({ ...units, [key]: e.target.value })}>
                {(key === "weight" ? ["kg", "lb"] : key === "height" ? ["cm", "ft"] : ["km", "mi"]).map(unit => <option key={unit}>{unit}</option>)}
              </select></label>)}</div>}
          </>}
          {screen === "about" && <>
            <div className="grid grid-cols-2 gap-2">
              <label className="grid gap-1 text-xs text-muted">{t("Age")}<input className={fieldClass} type="number" inputMode="numeric" value={age} onChange={e => setAge(e.target.value)} /></label>
              {units.height === "cm" ? <label className="grid gap-1 text-xs text-muted">{t("Height")} (cm)<input className={fieldClass} type="number" inputMode="decimal" value={height} onChange={e => setHeight(e.target.value)} /></label> :
                <div className="grid grid-cols-2 gap-1"><label className="grid gap-1 text-xs text-muted">ft<input className={fieldClass} type="number" value={feet} onChange={e => setFeet(e.target.value)} /></label><label className="grid gap-1 text-xs text-muted">in<input className={fieldClass} type="number" value={inches} onChange={e => setInches(e.target.value)} /></label></div>}
            </div>
            <label className="grid gap-1 text-xs text-muted">{t("Weight")} ({units.weight})<input className={fieldClass} type="number" inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} /></label>
            <div className="mt-auto pt-6"><p className="mb-2 text-xs text-muted">{t("Sex for calorie estimation (optional)")}</p>
              <div className="grid grid-cols-3 gap-2">{([["FEMALE", "Female"], ["MALE", "Male"], ["", "Prefer not to say"]] as const).map(([v, label]) =>
                <button key={v} type="button" aria-pressed={sex === v} onClick={() => { setSex(v); setConfirmed(false); }} className={`min-h-12 px-1 text-xs font-semibold ${sex === v ? "bg-action text-on-bright" : "bg-surface"}`}>{t(label)}</button>)}</div></div>
            <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-action" />
              {t("I am at least 19, am not pregnant or breastfeeding, and do not need clinical guidance for nutrition targets.")}</label>
          </>}
          {screen === "activity" && choice(activities, activity, setActivity)}
          {screen === "training" && choice(trainingOptions, training, setTraining)}
          {screen === "gym" && <>
            <p className="text-xs text-muted">{t("Experience")}</p>
            <div className="grid grid-cols-3 gap-2">{([["BEGINNER", "Beginner"], ["INTERMEDIATE", "Intermediate"], ["ADVANCED", "Advanced"]] as const).map(([v, label]) =>
              <button key={v} type="button" aria-pressed={experience === v} onClick={() => setExperience(v)} className={`min-h-12 px-1 text-xs font-semibold ${experience === v ? "bg-action text-on-bright" : "bg-surface"}`}>{t(label)}</button>)}</div>
            <p className="text-xs text-muted">{t("Available equipment")}</p>{choice(equipmentOptions, equipment, setEquipment)}
          </>}
          {screen === "running" && choice(runningOptions.map(([v, label]) => [v, units.distance === "mi" ? label.replace("2–3 km", "1–2 mi").replace("5 km", "3 mi").replace("10 km", "6 mi") : label]), runningLevel, setRunningLevel)}
          {screen === "days" && (training === "nutrition" ? <p className="text-sm text-muted">{t("Training is optional. You can add it later.")}</p> :
            <><div className="grid grid-cols-7 gap-1">{Array.from({ length: 7 }, (_, i) => i + 1).map(d =>
              <button type="button" key={d} aria-pressed={days === d} onClick={() => setDays(d)} className={`min-h-12 font-semibold ${days === d ? "bg-action text-on-bright" : "bg-surface"}`}>{d}</button>)}</div>
              <p className="text-center text-sm font-semibold">{days} {t("days per week")}</p></>)}
        </div>
        <div className="mt-auto pt-6">{error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
          <button type="submit" className={actionClass}>{t(screen === "days" ? "See my plan" : "Continue")}</button></div>
      </form>}
    </div>
  </main>;
};
