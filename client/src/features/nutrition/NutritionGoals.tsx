import { BackButton } from "../../components/common/BackButton";
import { useLanguage } from "../../lib/language";
import { notify } from "../../lib/notifications";
import type { NutritionSuggestion } from "./nutrition-estimates";
import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";
import { useApi } from "../../lib/api-context";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { Link } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import { TargetPlanner } from "./TargetPlanner";
import { nutritionProgress } from "./nutrition-progress";

const fields = [
  { key: "calories", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
  { key: "fibre", label: "Fibre", unit: "g" },
  { key: "waterMl", label: "Water", unit: "ml" },
] as const;
type Nutrient = (typeof fields)[number]["key"];
type Goals = Partial<Record<Nutrient, number>>;
const emptyGoals: Goals = {};
const draftNumber = (value: number | undefined) => value === undefined ? "" : String(Number(value.toFixed(1)));

const readGoals = (key: string): Goals => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    return Object.fromEntries(fields.flatMap(({ key: nutrient }) =>
      typeof stored?.[nutrient] === "number" && Number.isFinite(stored[nutrient]) && stored[nutrient] > 0
        ? [[nutrient, stored[nutrient]]] : [],
    ));
  } catch { return {}; }
};

export const NutritionGoals = ({ intake, onCalorieGoal, compact = false, plannerPage = false, customPage = false }: {
  intake: Record<Nutrient, number> & { missingNutrients?: string[] };
  onCalorieGoal?: (goal: number | null) => void;
  compact?: boolean;
  plannerPage?: boolean;
  customPage?: boolean;
}) => {
  const navigate = useNavigate();
  const { t, locale } = useLanguage();
  const { api, user } = useApi();
  const [estimate, setEstimate] = useState<NutritionSuggestion | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const estimateRequest = useRef(0);
  const manuallyEdited = useRef(false);
  const suggested = estimate?.suggested;
  const suggestionNote = estimate?.note ?? "";
  const storageKey = `laurdo.nutrition-goals.${user?.id ?? "guest"}`;
  const [customGoals, setCustomGoals] = useState<Goals | null>(() => {
    try { return localStorage.getItem(storageKey) === null ? null : readGoals(storageKey); } catch { return null; }
  });
  const goals: Goals = customGoals ?? suggested ?? emptyGoals;
  const useAutomatic = () => {
    try { localStorage.removeItem(storageKey); setCustomGoals(null); manuallyEdited.current = false; void recalculate(); notify.success("Automatic targets enabled. Your saved plan or profile supplies the estimate."); }
    catch { setError("Could not change target preferences on this device."); }
  };
  const [draft, setDraft] = useState<Partial<Record<Nutrient, string>>>({});
  const [open, setOpen] = useState(false);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recalculate = useCallback(async (fill = false, showDialog = false) => {
    const request = ++estimateRequest.current;
    if (showDialog) { manuallyEdited.current = false; setError(null); setOpen(true); }
    setCalculating(true); setEstimateError(null);
    try {
      const result = await api.request<{ data: NutritionSuggestion }>("/auth/me/nutrition-suggestion");
      if (request !== estimateRequest.current) return;
      setEstimate(result.data);
      if (fill && result.data.suggested && (!showDialog || !manuallyEdited.current)) {
        manuallyEdited.current = true;
        const values = result.data.suggested;
        setDraft(Object.fromEntries(fields.map(({ key }) => [key, draftNumber(values[key])])));
        setError(null);
        notify.info("Suggestions recalculated from your saved profile. Review and save to apply.");
      }
    } catch (err) { if (request === estimateRequest.current) setEstimateError(err instanceof Error ? err.message : "Could not calculate targets. Try again."); }
    finally { if (request === estimateRequest.current) setCalculating(false); }
  }, [api]);
  useEffect(() => { void recalculate(); return () => { estimateRequest.current++; }; }, [recalculate, user]);
  useEffect(() => {
    if ((open || customPage) && (suggested || customGoals) && !manuallyEdited.current) {
      setDraft(Object.fromEntries(fields.map(({ key }) => [key, draftNumber(goals[key])])));
    }
  }, [open, customPage, suggested, customGoals, goals]);
  const edit = () => {
    manuallyEdited.current = false;
    setDraft(Object.fromEntries(fields.map(({ key }) => [key, draftNumber(goals[key] ?? suggested?.[key])])));
    setError(null); setOpen(true);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const next = Object.fromEntries(fields.flatMap(({ key }) => draft[key]?.trim() ? [[key, Number(draft[key])]] : []));
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setCustomGoals(next); setOpen(false);
      notify.success("Daily nutrition targets saved on this device.");
      if (customPage) navigate("/nutrition/planner");
    } catch { setError("Could not save goals. Check that browser storage is available."); notify.error("Could not save nutrition targets on this device."); }
  };
  const calories = intake.calories;
  const calorieGoal = goals.calories;
  useEffect(() => { onCalorieGoal?.(calorieGoal ?? null); }, [onCalorieGoal, calorieGoal]);
  const caloriesIncomplete = intake.missingNutrients?.includes("calories") ?? false;
  const remaining = calorieGoal === undefined || caloriesIncomplete ? null : calorieGoal - calories;
  const progress = nutritionProgress(caloriesIncomplete ? undefined : calories, calorieGoal);
  const format = (value: number) => Math.round(value).toLocaleString(locale);
  const calorieLabel = t(caloriesIncomplete ? "Calories logged · partial" : remaining === null ? "Calories logged" : remaining < 0 ? "Calories above target" : "Calories left");
  const calorieTotal = format(remaining === null ? calories : Math.abs(remaining));
  const cards = [
    { key: "protein", label: "Protein", surface: "bg-lavender" },
    { key: "carbs", label: "Carbs", surface: "bg-butter" },
    { key: "fat", label: "Fat", surface: "bg-blush" },
    { key: "fibre", label: "Fibre", surface: "bg-mint" },
  ] as const;
  const customForm = (
      <form onSubmit={save} className="grid gap-4">
        <section className="grid gap-3 rounded-2xl bg-soft p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">{t("Suggested targets")}</h3>
            <span className="text-xs text-muted">{t("Daily")}</span>
          </div>
          {calculating && <p role="status" className="text-xs text-muted">{t("Calculating…")}</p>}
          {estimateError && <p role="alert" className="text-xs text-red-400">{estimateError} <button type="button" className="underline" onClick={() => void recalculate()}>{t("Retry")}</button></p>}
          {suggested ? <>
            <div className="grid grid-cols-2 gap-2">
              {[{ label: "Resting calories", value: estimate?.bmr }, { label: "Maintenance", value: estimate?.tdee }].map(item =>
                <div key={item.label} className="rounded-xl bg-surface p-3">
                  <p className="text-[11px] text-muted">{t(item.label)}</p>
                  <strong className="text-sm">{item.value == null ? "—" : Math.round(item.value).toLocaleString(locale)} kcal</strong>
                </div>)}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm">{t("Calorie target")}</span>
              <strong className="text-lg text-action">{Math.round(suggested.calories).toLocaleString(locale)} kcal</strong>
            </div>
            {suggestionNote && <p className="text-xs leading-relaxed text-muted">{suggestionNote}</p>}
            <Button variant="outline" type="button" disabled={calculating} onClick={() => void recalculate(true)}>{t("Fill suggested targets")}</Button>
          </> : <p className="text-xs leading-relaxed text-muted">{t("Add your age, height, weight and activity level in your")} <Link className="underline" to="/profile" onClick={() => setOpen(false)}>{t("profile")}</Link>.</p>}
          <details className="text-xs text-muted">
            <summary className="cursor-pointer">{t("How estimates work")}</summary>
            <p className="mt-2 leading-relaxed">{t("Estimates use your profile or saved planner target. Review your weight trend over several weeks. Pregnancy and breastfeeding require individual guidance.")}</p>
          </details>
        </section>
        <section className="grid gap-3">
          <h3 className="text-sm font-bold">{t("Custom daily targets")}</h3>
          <Field label={t("Calories (kcal)")} type="number" inputMode="decimal" min="0.1" step="0.1" value={draft.calories ?? ""} placeholder={t("No target")}
            onChange={event => { manuallyEdited.current = true; setDraft(current => ({ ...current, calories: event.target.value })); }} />
          <div className="grid grid-cols-2 gap-3">
            {fields.filter(field => field.key !== "calories" && (!customPage || field.key !== "waterMl")).map(field => <Field key={field.key} label={t(field.label) + " (" + field.unit + ")"} type="number" inputMode="decimal"
              min="0.1" step="0.1" value={draft[field.key] ?? ""} placeholder={t("No target")}
              onChange={event => { manuallyEdited.current = true; setDraft(current => ({ ...current, [field.key]: event.target.value })); }} />)}
          </div>
        </section>
        <p className="text-xs leading-relaxed text-muted">{t("Custom targets are saved on this device. Leave a field blank to remove its target.")}</p>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <footer className="grid gap-2">
          <Button className="w-full" type="submit">{t("Save targets")}</Button>
          <Button className="w-full" variant="outline" type="button" onClick={() => { if (customPage) navigate("/nutrition/planner"); else setOpen(false); }}>{t("Cancel")}</Button>
        </footer>
      </form>
  );
  if (customPage) return <section className="target-planner-page custom-targets-page mx-auto grid w-full max-w-xl gap-4">
    <header className="flex items-center gap-3">
      <BackButton onClick={() => navigate("/nutrition/planner")} />
      <h1 className="text-lg font-bold">{t("Your daily targets")}</h1>
    </header>
    {customForm}
  </section>;
  return <div className="grid gap-3">
    {!plannerPage && (compact ? (
      <>
      <section aria-labelledby="nutrition-calorie-heading" className="grid min-w-0 gap-2 bg-action p-4 text-on-bright sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="nutrition-calorie-heading" className="text-xs font-medium">{calorieLabel}</h2>
          <button type="button" onClick={() => navigate("/nutrition/planner")}
            className="min-h-9 text-right text-xs font-semibold hover:underline">
            Calorie &amp; macro planner
          </button>
        </div>
        <strong className="block wrap-anywhere text-[clamp(36px,11vw,48px)] leading-none font-bold tracking-tight tabular-nums">{calorieTotal}</strong>
        <div className="h-1.5 overflow-hidden bg-black/25" role="progressbar" aria-label={t("Calorie target")}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
          <div className="h-full bg-white" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-xs">{calorieGoal ? `${format(calories)} ${t("of")} ${format(calorieGoal)} kcal ${t("eaten")}` : `${format(calories)} kcal ${t("logged")}`}</p>
      </section>
        <dl className="grid grid-cols-2 gap-2">
          {cards.map(({ key, label }) => {
            const target = goals[key];
            const incomplete = intake.missingNutrients?.includes(key);
            return <div key={key} className="min-w-0 bg-surface px-3 py-2.5">
              <dt className="text-xs text-muted">{t(label)}</dt>
              <dd className="mt-0.5 text-xs text-muted"><strong className="text-xl leading-tight text-ink tabular-nums">{format(intake[key])}</strong>{target ? ` ${t("of")} ${format(target)} g` : " g"}{incomplete && <span aria-label={t("Partial")}>*</span>}</dd>
            </div>;
          })}
        </dl>
      </>
    ) : <>
    <section className="grid gap-2.5 rounded-[24px] bg-action p-5 text-on-bright">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{calorieLabel}</h2>
        <button type="button" onClick={() => setPlannerOpen(true)}
          className="max-w-[55%] rounded-full bg-black/10 px-3 py-1.5 text-right text-[11px] font-semibold hover:bg-black/15">Calorie &amp; macro planner</button>
      </div>
      <strong className="block text-[clamp(40px,12vw,60px)] leading-none font-bold tracking-tight tabular-nums">{calorieTotal}</strong>
      <div className="h-2 overflow-hidden rounded-full bg-white/35" role="progressbar" aria-label={t("Calorie target")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full rounded-full bg-on-bright" style={{ width: `${progress}%` }} />
      </div>
      <p className="text-xs font-medium">{calorieGoal ? `${Math.round(calories).toLocaleString(locale)} of ${Math.round(calorieGoal).toLocaleString(locale)} kcal ${t("eaten")}` : `${Math.round(calories).toLocaleString(locale)} kcal ${t("logged")}`}</p>
    </section>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {cards.map(({ key, label, surface }) => <div key={key} className={`min-w-0 rounded-[20px] px-4 py-3 text-on-bright ${surface}`}>
        <h3 className="text-[13px] font-medium">{t(label)}</h3>
        <p className="text-[30px] leading-[1.15] font-bold tracking-tight tabular-nums">{Math.round(intake[key]).toLocaleString(locale)}</p>
        <p className="mt-0.5 text-[12px] font-medium">{goals[key] ? `${t("of")} ${Math.round(goals[key]!).toLocaleString(locale)} g` : "g"}{intake.missingNutrients?.includes(key) && " · partial"}</p>
      </div>)}
    </div>
    </>)}
    {!!intake.missingNutrients?.length && <p className="text-xs text-muted">Some foods have missing nutrition values. Marked totals include only known values.</p>}
    {(plannerOpen || plannerPage) && <TargetPlanner open page={plannerPage} onClose={() => { if (plannerPage) navigate("/nutrition"); else setPlannerOpen(false); }} onCustom={() => {
      if (plannerPage) navigate("/nutrition/planner/custom");
      else { setPlannerOpen(false); edit(); }
    }} onSaved={() => {
      try { localStorage.removeItem(storageKey); } catch { /* Saved server targets still remain available. */ }
      setCustomGoals(null); void recalculate();
      notify.success("Target snapshot saved.");
    }} />}
    {customGoals && <button type="button" className="justify-self-start text-xs text-muted underline" onClick={useAutomatic}>{t("Use automatic targets")}</button>}
    {estimateError && !customGoals && <p className="text-xs text-muted" role="alert">{estimateError} <button type="button" className="underline" onClick={() => void recalculate()}>{t("Retry")}</button></p>}
    <Dialog open={open} onOpenChange={setOpen} title={t("Your daily targets")}>{customForm}</Dialog>
  </div>;
};
