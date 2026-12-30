import { LaurdoMark } from "../../components/common/LaurdoMark";
import { formatMessage, formatTrainingCount } from "../../lib/format-count";
import { useLanguage } from "../../lib/language";
import { LanguageSelector } from "../../components/common/LanguageSelector";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Compass, Dumbbell, House, PersonStanding, Sparkles, Zap } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useApi, type User } from "../../lib/api-context";
import { Feedback } from "../../components/common/Feedback";
import { Button } from "../../components/ui/button";
import { recommendedPrograms, type TrainingPreferences } from "../workouts/programs/program-recommendations";
import { CM_PER_INCH, KG_PER_LB, convertMeasurement, metricMeasurement, validOptionalNumber } from "./onboarding-values";

const goals = [{ value: "MUSCLE", label: "Build muscle" }, { value: "STRENGTH", label: "Get stronger" }, { value: "FITNESS", label: "Improve fitness" }, { value: "CONSISTENCY", label: "Build a habit" }] as const;
const experiences = [{ value: "BEGINNER", label: "Beginner", detail: "New to training or getting started again" }, { value: "INTERMEDIATE", label: "Intermediate", detail: "I train regularly and know the basics" }, { value: "ADVANCED", label: "Experienced", detail: "I have several years of consistent training" }] as const;
const styles = [{ value: "GYM", label: "Gym", Icon: Dumbbell }, { value: "HOME", label: "Home workout", Icon: House }, { value: "CALISTHENICS", label: "Calisthenics", Icon: PersonStanding }, { value: "CROSSFIT", label: "CrossFit", Icon: Zap }] as const;
const genders = [{ value: "MAN", label: "Man" }, { value: "WOMAN", label: "Woman" }, { value: "NON_BINARY", label: "Non-binary" }, { value: "ANOTHER", label: "Another identity" }, { value: "PREFER_NOT", label: "Prefer not to say" }] as const;
const steps = ["Age", "Gender", "Height", "Weight", "Goal", "Experience", "Workout style", "Your start"] as const;
const choiceClass = "flex min-h-15 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm transition-colors hover:border-accent/60 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent";
const inputClass = "block w-full rounded-2xl border border-line bg-surface px-5 py-5 text-center text-4xl font-semibold tabular-nums text-ink outline-none placeholder:text-muted/50 focus:border-accent focus-visible:outline-2 focus-visible:outline-accent";

export const OnboardingPage = () => {
  const { api, user, setSession } = useApi();
  const { t, locale } = useLanguage();
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [age, setAge] = useState(user?.age?.toString() ?? "");
  const [gender, setGender] = useState<TrainingPreferences["gender"] | "">(user?.trainingPreferences?.gender ?? "");
  const [height, setHeight] = useState(user?.heightCm?.toString() ?? "");
  const [weight, setWeight] = useState(user?.weightKg?.toString() ?? "");
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [heightFeet, setHeightFeet] = useState("");
  const [heightInches, setHeightInches] = useState("");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lb">("kg");
  const [goal, setGoal] = useState<TrainingPreferences["goal"] | "">(user?.trainingPreferences?.goal ?? "");
  const [experience, setExperience] = useState<TrainingPreferences["experience"] | "">(user?.trainingPreferences?.experience ?? "");
  const [workoutType, setWorkoutType] = useState<TrainingPreferences["workoutType"] | "">(user?.trainingPreferences?.workoutType ?? "");
  const [start, setStart] = useState<"GUIDED" | "OWN" | "">("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recommendations = goal && experience && workoutType ? recommendedPrograms({ goal, experience, workoutType }) : [];
  useEffect(() => { window.scrollTo(0, 0); heading.current?.focus(); }, [step]);
  const goBack = () => { setError(null); setStep(current => Math.max(0, current - 1)); };
  const next = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsedAge = age.trim() ? Number(age) : null;
    const imperialHeight = heightFeet.trim() || heightInches.trim() ? String(Number(heightFeet || 0) * 12 + Number(heightInches || 0)) : "";
    const heightCm = metricMeasurement(heightUnit === "cm" ? height : imperialHeight, heightUnit === "cm" ? 1 : CM_PER_INCH);
    const weightKg = metricMeasurement(weight, weightUnit === "kg" ? 1 : KG_PER_LB);
    if (step === 0 && !validOptionalNumber(parsedAge, 1, 120, true)) { setError(t("Enter an age between 1 and 120.")); return; }
    if (step === 2 && (heightUnit === "ft" && (heightFeet.trim() || heightInches.trim()) && (!Number.isInteger(Number(heightFeet || 0)) || Number(heightInches || 0) < 0 || Number(heightInches || 0) >= 12) || !validOptionalNumber(heightCm, 50, 260))) { setError(t("Enter a height between 50 and 260 cm.")); return; }
    if (step === 3 && !validOptionalNumber(weightKg, 20, 400)) { setError(t("Enter a weight between 20 and 400 kg.")); return; }
    if (step === 4 && !goal || step === 5 && !experience || step === 6 && !workoutType || step === 7 && !start) { setError(t("Choose an option to continue.")); return; }
    if (step < 7) { setStep(current => current + 1); return; }
    if (!user || !goal || !experience || !workoutType) return;
    setSaving(true);
    try {
      const result = await api.request<{ data: User }>("/auth/me", { method: "PATCH", body: JSON.stringify({
        name: user.name, avatarId: user.avatarId ?? "AVATAR_01", age: parsedAge, heightCm, weightKg,
        trainingPreferences: { goal, experience, workoutType, ...(gender ? { gender } : {}) },
      }) });
      setSession(result.data);
      if (start === "OWN") navigate("/workouts/gym/discover", { replace: true, state: { fromLog: true } });
      else setStep(8);
    } catch (err) { setError(err instanceof Error ? err.message : t("Could not save your preferences. Try again.")); }
    finally { setSaving(false); }
  };
  const titles = ["How old are you?", "How do you describe your gender?", "What is your height?", "What is your weight?", "What would you like to work on?", "How much experience do you have?", "Where do you like to train?", "How would you like to begin?", "Your starting points"];
  const descriptions = ["Optional. This helps make your profile more useful.", "Optional. Your choice does not affect your program suggestions.", "Optional. You can update this in your profile later.", "Optional. You can update this in your profile later.", "Choose the goal that matters most to you right now.", "Choose the option that feels closest.", "Choose your preferred training style.", "Choose a starting point. You can always do both.", "Suggested from your goal, experience, and workout style."];
  const units = (kind: "height" | "weight") => <div role="group" aria-label={t(kind === "height" ? "Height entry unit" : "Weight entry unit")} className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1">
    {(kind === "height" ? ["cm", "ft"] : ["kg", "lb"]).map(unit => <button key={unit} type="button" aria-pressed={kind === "height" ? heightUnit === unit : weightUnit === unit} className="min-h-11 rounded-lg text-sm text-muted transition-colors aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" onClick={() => {
      if (kind === "height" && unit !== heightUnit) {
        if (unit === "ft") {
          const inches = height ? Number(height) / CM_PER_INCH : 0;
          setHeightFeet(height ? String(Math.floor(inches / 12)) : "");
          setHeightInches(height ? String(Number((inches % 12).toFixed(1))) : "");
        } else setHeight(heightFeet || heightInches ? String(Number(((Number(heightFeet || 0) * 12 + Number(heightInches || 0)) * CM_PER_INCH).toFixed(1))) : "");
        setHeightUnit(unit as "cm" | "ft");
      }
      if (kind === "weight" && unit !== weightUnit) { setWeight(value => convertMeasurement(value, unit === "kg" ? KG_PER_LB : 1 / KG_PER_LB)); setWeightUnit(unit as "kg" | "lb"); }
    }}>{unit}</button>)}
  </div>;
  return <main className="min-h-dvh bg-canvas px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(28px,env(safe-area-inset-bottom))] text-ink sm:px-6">
    <div className="mx-auto flex min-h-[calc(100dvh-44px-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-lg flex-col">
      <header className="mb-8 flex items-center justify-between gap-3">
        <Link to="/" className="inline-flex items-center gap-2 text-2xl font-extrabold tracking-tight text-accent" aria-label={t("Laurdo home")}><LaurdoMark /> <span className="max-[380px]:sr-only">laurdo</span></Link>
        <div className="flex items-center gap-1 max-[480px]:[&>label>svg]:hidden"><LanguageSelector /><Button variant="ghost" size="sm" disabled={saving} onClick={() => navigate("/", { replace: true })}>{step === 8 ? t("Home") : t("Do this later")}</Button></div>
      </header>
      {step < 8 && <div className="mb-7"><div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted"><span>{t("Getting started")}</span><span>{formatMessage(t("{current} of {total}"), { current: new Intl.NumberFormat(locale).format(step + 1), total: new Intl.NumberFormat(locale).format(steps.length) })}</span></div><div role="progressbar" aria-label={t("Setup progress")} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} className="h-1.5 overflow-hidden rounded-full bg-soft"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${(step + 1) / steps.length * 100}%` }} /></div></div>}
      <div className="mb-6 flex min-h-10 items-center gap-3">{step > 0 && <button type="button" className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" onClick={goBack} disabled={saving} aria-label={t("Back")}><ArrowLeft size={18} aria-hidden="true" /></button>}<span className="text-xs font-semibold uppercase tracking-[.12em] text-accent">{step < 8 ? t(steps[step]) : t("Your plan")}</span></div>
      <h1 ref={heading} tabIndex={-1} className="text-[28px] font-semibold leading-tight tracking-tight outline-none sm:text-3xl">{t(titles[step])}</h1>
      <p className="mt-2 mb-7 text-sm leading-relaxed text-muted">{t(descriptions[step])}</p>
      {step < 8 ? <form onSubmit={next} noValidate className="flex flex-1 flex-col gap-6">
        <fieldset disabled={saving} className="flex-1 space-y-4">
          {step === 0 && <div className="rounded-2xl border border-line bg-surface p-5"><label className="mb-3 block text-sm font-medium" htmlFor="onboard-age">{t("Age in years")}</label><input id="onboard-age" type="number" inputMode="numeric" min="1" max="120" step="1" value={age} onChange={event => setAge(event.target.value)} placeholder="—" className={inputClass} /><p className="mt-3 text-center text-xs text-muted">{t("You can leave this blank.")}</p></div>}
          {step === 1 && <div className="grid gap-2">{genders.map(option => <label key={option.value} className={choiceClass}><input type="radio" name="gender" value={option.value} checked={gender === option.value} onChange={() => setGender(option.value)} className="size-4 accent-accent" /><span>{t(option.label)}</span></label>)}</div>}
          {step === 2 && <div className="space-y-4">{units("height")}{heightUnit === "cm" ? <><label className="block text-sm font-medium" htmlFor="onboard-height">{t("Height")} <span className="text-muted">(cm)</span></label><input id="onboard-height" type="number" inputMode="decimal" min="0" step="any" value={height} onChange={event => setHeight(event.target.value)} placeholder="—" className={inputClass} /></> : <div className="grid grid-cols-2 gap-3"><div><label className="mb-2 block text-sm font-medium" htmlFor="onboard-feet">{t("Feet")}</label><input id="onboard-feet" type="number" inputMode="numeric" min="0" step="1" value={heightFeet} onChange={event => setHeightFeet(event.target.value)} placeholder="—" className={inputClass} /></div><div><label className="mb-2 block text-sm font-medium" htmlFor="onboard-inches">{t("Inches")}</label><input id="onboard-inches" type="number" inputMode="decimal" min="0" max="11.9" step="any" value={heightInches} onChange={event => setHeightInches(event.target.value)} placeholder="—" className={inputClass} /></div></div>}<p className="text-xs leading-relaxed text-muted">{t("This unit is only for entering your height; the app displays cm.")}</p></div>}
          {step === 3 && <div className="space-y-4">{units("weight")}<label className="block text-sm font-medium" htmlFor="onboard-weight">{t("Weight")} <span className="text-muted">({weightUnit})</span></label><input id="onboard-weight" type="number" inputMode="decimal" min="0" step="any" value={weight} onChange={event => setWeight(event.target.value)} placeholder="—" className={inputClass} /><p className="text-xs leading-relaxed text-muted">{t("This unit is only for entering your weight; the app displays kg.")}</p></div>}
          {step === 4 && <div className="grid gap-2 sm:grid-cols-2">{goals.map(option => <label key={option.value} className={choiceClass}><input type="radio" name="goal" value={option.value} checked={goal === option.value} onChange={() => setGoal(option.value)} className="size-4 accent-accent" /><span>{t(option.label)}</span></label>)}</div>}
          {step === 5 && <div className="grid gap-2">{experiences.map(option => <label key={option.value} className={choiceClass}><input type="radio" name="experience" value={option.value} checked={experience === option.value} onChange={() => setExperience(option.value)} className="size-4 accent-accent" /><span><span className="block font-medium">{t(option.label)}</span><span className="mt-1 block text-xs leading-relaxed text-muted">{t(option.detail)}</span></span></label>)}</div>}
          {step === 6 && <div className="grid grid-cols-2 gap-2">{styles.map(({ value, label, Icon }) => <label key={value} className={choiceClass}><input type="radio" name="workoutType" value={value} checked={workoutType === value} onChange={() => setWorkoutType(value)} className="sr-only" /><Icon size={19} className="shrink-0 text-accent" aria-hidden="true" /><span className="flex-1">{t(label)}</span>{workoutType === value && <Check size={16} aria-hidden="true" />}</label>)}</div>}
          {step === 7 && <div className="grid gap-2">{[{ value: "GUIDED" as const, label: "Explore suggested programs", detail: "See a few plans picked for your goals.", Icon: Compass }, { value: "OWN" as const, label: "Build my own workout", detail: "Start with a blank workout or make a routine.", Icon: Sparkles }].map(({ value, label, detail, Icon }) => <label key={value} className={choiceClass}><input type="radio" name="start" value={value} checked={start === value} onChange={() => setStart(value)} className="size-4 accent-accent" /><Icon className="shrink-0 text-accent" size={19} aria-hidden="true" /><span><span className="block font-medium">{t(label)}</span><span className="mt-1 block text-xs leading-relaxed text-muted">{t(detail)}</span></span></label>)}</div>}
        </fieldset>
        <Feedback error={error} />
        <Button type="submit" disabled={saving} className="w-full">{saving ? t("Saving…") : step === 7 ? t("Finish setup") : t("Continue")}<ArrowRight size={16} aria-hidden="true" /></Button>
        <p className="text-center text-xs leading-relaxed text-muted">{t("You can change your answers later.")}</p>
      </form> : <>
        <div className="space-y-3">{recommendations.map(program => <article key={program.id} className="rounded-xl border border-line bg-surface p-4"><Dumbbell size={20} className="mb-3 text-accent" aria-hidden="true" /><h2 className="text-lg font-semibold">{program.title}</h2><p className="mt-1 text-xs text-muted">{t(program.level)} · {formatTrainingCount(locale, program.days.length, "daysPerWeek")}</p><p className="mt-3 text-sm leading-relaxed text-muted">{program.description}</p><Button className="mt-4 w-full" onClick={() => navigate(`/workouts/gym/programs?program=${program.id}`)}>{t("View program")}<ArrowRight size={16} aria-hidden="true" /></Button></article>)}</div>
        <p className="my-5 text-sm leading-relaxed text-muted">{t("Open a day to see exercise demos, then start or schedule it.")}</p><div className="grid grid-cols-2 gap-3"><Button variant="outline" onClick={() => setStep(4)}>{t("Change preferences")}</Button><Button variant="outline" onClick={() => navigate("/workouts/gym/programs")}>{t("All programs")}</Button></div>
      </>}
    </div>
  </main>;
};
