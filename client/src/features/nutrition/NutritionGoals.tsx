import { useLanguage } from "../../lib/language";
import { notify } from "../../lib/notifications";
import { ProfileButton } from "../auth/ProfileButton";
import type { NutritionSuggestion } from "./nutrition-estimates";
import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";
import { Settings2 } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { Link } from "react-router-dom";

const fields = [
  { key: "calories", label: "Calories", unit: "kcal", color: "var(--action)", colorClass: "bg-action" },
  { key: "protein", label: "Protein", unit: "g", color: "#8b5cf6", colorClass: "bg-[#8b5cf6]" },
  { key: "carbs", label: "Carbs", unit: "g", color: "#e5a118", colorClass: "bg-[#e5a118]" },
  { key: "fat", label: "Fat", unit: "g", color: "#ec4899", colorClass: "bg-[#ec4899]" },
  { key: "fibre", label: "Fibre", unit: "g", color: "#34a76d", colorClass: "bg-[#34a76d]" },
  { key: "waterMl", label: "Water", unit: "ml", color: "#3599e8", colorClass: "bg-[#3599e8]" },
] as const;
type Nutrient = (typeof fields)[number]["key"];
type Goals = Partial<Record<Nutrient, number>>;
const emptyGoals: Goals = {};

const readGoals = (key: string): Goals => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "{}");
    return Object.fromEntries(fields.flatMap(({ key: nutrient }) =>
      typeof stored?.[nutrient] === "number" && Number.isFinite(stored[nutrient]) && stored[nutrient] > 0
        ? [[nutrient, stored[nutrient]]] : [],
    ));
  } catch { return {}; }
};

export const NutritionGoals = ({ intake }: { intake: Record<Nutrient, number> }) => {
  const { t, locale } = useLanguage();
  const { api, user } = useApi();
  const [estimate, setEstimate] = useState<NutritionSuggestion | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const estimateRequest = useRef(0);
  const manuallyEdited = useRef(false);
  const suggested = estimate?.suggested;
  const suggestionNote = estimate?.note ?? "";
  const adjusted = estimate?.adjusted ?? false;
  const missingProfileFields = [
    !user?.heightCm && "height",
    !user?.weightKg && "weight",
    (!user?.age || user.age < 19) && "age (19 or older)",
    !user?.nutritionSex && "sex used for calculation",
    !user?.activityLevel && "typical activity level",
  ].filter(Boolean).join(", ");
  const storageKey = `laurdo.nutrition-goals.${user?.id ?? "guest"}`;
  const [customGoals, setCustomGoals] = useState<Goals | null>(() => {
    try { return localStorage.getItem(storageKey) === null ? null : readGoals(storageKey); } catch { return null; }
  });
  const goals: Goals = customGoals ?? suggested ?? emptyGoals;
  const useAutomatic = () => {
    try { localStorage.removeItem(storageKey); setCustomGoals(null); manuallyEdited.current = false; void recalculate(); notify.success("Automatic targets enabled. They update from your saved profile."); }
    catch { setError("Could not change target preferences on this device."); }
  };
  const [draft, setDraft] = useState<Partial<Record<Nutrient, string>>>({});
  const [open, setOpen] = useState(false);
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
        setDraft(Object.fromEntries(fields.map(({ key }) => [key, String(values[key])])));
        setError(null);
        notify.info("Suggestions recalculated from your saved profile. Review and save to apply.");
      }
    } catch (err) { if (request === estimateRequest.current) setEstimateError(err instanceof Error ? err.message : "Could not calculate targets. Try again."); }
    finally { if (request === estimateRequest.current) setCalculating(false); }
  }, [api]);
  useEffect(() => { void recalculate(); return () => { estimateRequest.current++; }; }, [recalculate, user]);
  useEffect(() => {
    if (open && suggested && !manuallyEdited.current) {
      setDraft(Object.fromEntries(fields.map(({ key }) => [key, String(goals[key] ?? suggested[key])])));
    }
  }, [open, suggested, goals]);
  const edit = () => {
    manuallyEdited.current = false;
    setDraft(Object.fromEntries(fields.map(({ key }) => [key, (goals[key] ?? suggested?.[key])?.toString() ?? ""])));
    setError(null); setOpen(true);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const next = Object.fromEntries(fields.flatMap(({ key }) => draft[key]?.trim() ? [[key, Number(draft[key])]] : []));
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setCustomGoals(next); setOpen(false);
      notify.success("Daily nutrition targets saved on this device.");
    } catch { setError("Could not save goals. Check that browser storage is available."); notify.error("Could not save nutrition targets on this device."); }
  };
  const calories = intake.calories;
  const calorieGoal = goals.calories;
  const calorieProgress = calorieGoal ? Math.min(100, Math.max(0, calories / calorieGoal * 100)) : 0;
  const circumference = 2 * Math.PI * 58;
  return <Card className="rounded-[14px] border-line bg-surface shadow-none md:h-full">
    <CardHeader className="px-6 pt-6 pb-4 max-md:px-4 max-md:pt-4 max-md:pb-2">
      <div className="flex items-center justify-between gap-4">
        <CardTitle className="text-lg">{t('Your daily nutrition')}</CardTitle>
        <Button variant="outline" size="sm" onClick={edit}><Settings2 size={15} />{Object.keys(goals).length ? t("Edit targets") : t("Set targets")}</Button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted max-md:mt-1.5">{customGoals ? t("Your targets are saved on this browser. You can edit them anytime.") : t("Targets update automatically from your saved profile. You can edit them anytime.")}</p>
    </CardHeader>
    <CardContent className="px-6 pt-2 pb-6 max-md:px-4 max-md:pb-4">
      {customGoals && <div className="mb-4 flex justify-end text-xs max-md:mb-2"><button type="button" className="text-muted underline hover:text-ink" disabled={calculating} onClick={useAutomatic}>{t('Use automatic targets')}</button></div>}
      {estimateError && !customGoals && <p className="mb-4 text-xs text-muted" role="alert">{estimateError} <button type="button" className="underline" onClick={() => void recalculate()}>{t('Retry')}</button></p>}
      <div className="grid grid-cols-[minmax(220px,0.8fr)_minmax(0,2.2fr)] items-center gap-8 max-lg:grid-cols-1 max-lg:gap-6 max-md:gap-3">
        <div className="flex flex-col items-center gap-5 max-md:flex-row max-md:gap-4">
          <div className="relative size-36 shrink-0 max-md:size-24" role="img" aria-label={`Calories: ${calories} kcal logged${calorieGoal ? ` of ${calorieGoal}` : ""}`}>
            <svg className="size-full" viewBox="0 0 140 140" aria-hidden="true">
              <circle cx="70" cy="70" r="58" fill="none" stroke="var(--soft)" strokeWidth="9" />
              <circle cx="70" cy="70" r="58" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - calorieProgress / 100)} transform="rotate(-90 70 70)" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
              <strong className="text-[28px] font-semibold tracking-[-.045em] tabular-nums max-md:text-xl">{Math.round(calorieGoal ? Math.abs(calorieGoal - calories) : calories).toLocaleString(locale)}</strong>
              <span className="text-[10px] text-muted max-md:text-[8px]">{calorieGoal ? calories > calorieGoal ? t("kcal above target") : t("kcal remaining") : t("kcal logged")}</span>
            </div>
          </div>
          <div className="grid w-full max-w-[280px] grid-cols-2 gap-4 text-center max-md:gap-2">
            <div><span className="block text-[10px] text-muted">{t('Consumed')}</span><strong className="mt-2 block text-[17px] font-semibold tabular-nums">{calories.toLocaleString(locale)}<small className="ml-1 text-[9px] font-normal text-muted">kcal</small></strong></div>
            <div><span className="block text-[10px] text-muted">{t('Daily target')}</span>{calorieGoal ? <strong className="mt-2 block text-[17px] font-semibold tabular-nums">{calorieGoal.toLocaleString(locale)}<small className="ml-1 text-[9px] font-normal text-muted">kcal</small></strong> : <button className="mt-1 min-h-9 text-[11px] text-moss" type="button" onClick={edit}>{t('Set target')}</button>}</div>
          </div>
        </div>
        <div className="grid grid-cols-3 items-start gap-x-6 gap-y-6 max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-3 max-md:border-t max-md:border-line max-md:pt-4">
          {fields.filter((field) => field.key !== "calories").map((field) => {
            const amount = intake[field.key];
            const goal = goals[field.key];
            const percent = goal ? Math.min(100, Math.max(0, amount / goal * 100)) : 0;
            return <div key={field.key} className={`min-w-0 max-md:text-center ${field.key === "waterMl" ? "col-span-2 max-md:col-span-2" : ""}`}>
              <div className="flex items-center gap-2 max-md:justify-center"><span className={`${field.colorClass} size-1.75 shrink-0 rounded-full`} /><h3 className="text-xs font-semibold">{t(field.label)}</h3></div>
              <p className="my-3 flex flex-wrap items-baseline gap-1.5 max-md:my-2 max-md:justify-center"><strong className="text-[22px] font-semibold tracking-[-.035em] tabular-nums max-md:text-lg">{Number(amount.toFixed(1)).toLocaleString(locale)}</strong><span className="text-[10px] text-muted">{goal ? `/ ${goal.toLocaleString(locale)}` : ""} {field.unit}</span></p>
              <div className="h-1 overflow-hidden rounded bg-soft" role="progressbar" aria-label={t(field.label)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={`${amount} ${field.unit} logged${goal ? ` of ${goal}` : ", no target set"}`}><svg className="h-full w-full" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width={percent} height="1" fill={field.color} /></svg></div>
              {goal ? <p className="mt-1.75 text-[10px] leading-relaxed text-muted max-md:mt-1">{Number(Math.abs(goal - amount).toFixed(1)).toLocaleString(locale)} {field.unit} {amount > goal ? t("above target") : t("remaining")}</p> : <button type="button" className="mt-1 min-h-8 text-[10px] text-moss" onClick={edit}>{t('Set target')}</button>}
            </div>;
          })}
        </div>
      </div>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 border-t border-line pt-5 max-md:mt-4 max-md:gap-x-2.5 max-md:border-t-0 max-md:pt-0">
        <div className="min-w-0 text-left"><strong className="block text-left text-sm leading-5 font-semibold tabular-nums">{user?.targetWeightKg ? `${user.goalStartWeightKg ?? user.weightKg ?? "—"} → ${user.targetWeightKg} kg` : t("Personal weight goal")}</strong><p className="mt-1 max-w-prose text-left text-xs leading-relaxed text-muted">{user?.targetWeightKg ? `${Number(((user.goalDurationDays ?? 90) / 7).toFixed(1))}-week plan · Review suggestions to update daily targets.` : t("Set a target weight and timeline, or keep tracking without a goal.")}</p></div><ProfileButton showLabel className="max-md:shrink-0 max-md:self-start" />
      </div>
      <details className="mt-5 border-t border-line pt-4 max-md:mt-3 max-md:pt-2"><summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 text-xs font-semibold before:order-2 before:text-lg before:font-normal before:text-muted before:content-['+'] open:before:content-['−'] [&::-webkit-details-marker]:hidden">{t('Suggested daily targets')}<span className="ml-auto text-[11px] font-normal text-muted">{t('Based on your profile')}</span></summary><div className="pt-4">{calculating && <p role="status">{t('Recalculating suggestions…')}</p>}{estimateError && <p role="alert">{estimateError} <button type="button" className="underline" onClick={() => void recalculate()}>{t('Try again')}</button></p>}
        <div className="flex items-center justify-between gap-4 max-md:flex-col max-md:items-start"><div><h3 className="text-sm font-semibold">{t('Suggested for you')}</h3><p className="mt-1.25 text-xs leading-relaxed text-muted">{suggested ? adjusted ? t("Starting targets for your personal weight goal. Review before applying.") : t("Daily maintenance estimates from your measurements and activity level.") : t("Complete your profile to get personalised daily estimates.")}</p></div>{suggested ? <Button variant="outline" size="sm" disabled={calculating} onClick={() => void recalculate(true, true)}>{t('Review suggestions')}</Button> : <ProfileButton showLabel />}</div>
        {suggested ? <><div className="grid grid-cols-3 gap-4 py-5 max-sm:grid-cols-2 md:grid-cols-6">{fields.map((field) => <div key={field.key}><span className="text-[11px] text-muted">{t(field.label)}</span><strong className="mt-2 block text-xl font-semibold tracking-[-.03em]">{suggested[field.key].toLocaleString(locale)} <small className="text-[11px] font-normal text-muted">{field.unit}</small></strong></div>)}</div><p className="text-[11px] leading-[1.7] text-muted">{suggestionNote} Review and edit before saving. <a className="underline" href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noreferrer">{t('About energy estimates')}</a></p></> : !calculating && !estimateError && <p className="mt-3 text-[11px] leading-[1.7] text-muted">{missingProfileFields ? `Add or update in your profile: ${missingProfileFields}.` : suggestionNote || "Complete your profile to calculate suggestions."} You can also set targets manually.</p>}
      </div></details>
    </CardContent>
    <Dialog open={open} onOpenChange={setOpen} title={t("Your daily targets")} description={t("Suggestions fill automatically from your saved profile. Edit any value to suit your needs, then save. Leave a field blank to remove its target.")}>
      <form onSubmit={save} className="space-y-4"><div className="rounded-xl border border-line bg-soft p-4">{calculating && <p role="status">{t('Calculating from your latest saved profile…')}</p>}{estimateError && <p role="alert">{estimateError} <button type="button" className="underline" onClick={() => void recalculate()}>{t('Try again')}</button></p>}<h3 className="text-sm font-semibold">{t('Suggested from your profile')}</h3>{suggested ? <><div className="mt-3 grid gap-3 sm:grid-cols-3">{[{ label: "BMR · resting", value: estimate?.bmr }, { label: "TDEE · maintenance", value: estimate?.tdee }, { label: "Goal target", value: suggested.calories }].map((item) => <div className="flex justify-between gap-2 text-xs" key={item.label}><span className="text-muted">{item.label}</span><strong>{item.value?.toLocaleString(locale)} kcal</strong></div>)}</div><p className="mt-2 text-xs leading-5 text-muted">About {suggested.calories.toLocaleString(locale)} kcal/day {adjusted ? "as a starting target for your weight goal" : "to maintain your current weight"}. {suggestionNote}</p><Button className="mt-3" variant="outline" type="button" disabled={calculating} onClick={() => void recalculate(true)}>{t('Recalculate & fill suggestions')}</Button></> : <p className="mt-2 text-xs leading-5 text-muted">Add your height and weight in your <Link className="underline" to="/profile" onClick={() => setOpen(false)}>profile</Link> to get a suggested daily calorie target. You’ll also need your age (19 or older), sex used for the calculation, and typical activity level.</p>}<details className="mt-3 text-xs text-muted"><summary className="cursor-pointer">{t('How estimates work')}</summary><p className="mt-2 leading-5">BMR uses the adult <a className="underline" href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noreferrer">Mifflin–St Jeor equation</a>. TDEE multiplies BMR by a practical activity factor (1.2, 1.375, 1.55, 1.725 or 1.9). Goal starting adjustments are −300 kcal/day for loss, 0 for maintenance and +250 for gain. These factors and adjustments are estimates; the timeline does not guarantee a result. Our starting split is 20% protein, 50% carbs, and 30% fat within adult reference ranges, with 14 g fibre per 1,000 kcal. Fluids are a baseline beverage target, excluding water in food; exercise and heat can increase needs. These are editable estimates for adults, not a prescription, and exclude pregnancy and breastfeeding. <a className="underline" href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html" target="_blank" rel="noreferrer">{t('Nutrient references')}</a></p></details></div><div className="grid grid-cols-2 gap-4">{fields.map((field) => <Field key={field.key} label={`${t(field.label)} (${field.unit})`} type="number" inputMode="decimal" min="0.1" step="0.1" value={draft[field.key] ?? ""} placeholder={t("No target")} onChange={(event) => { manuallyEdited.current = true; setDraft((current) => ({ ...current, [field.key]: event.target.value })); }} />)}</div><p className="text-xs leading-5 text-muted">{t('Saving creates custom targets on this browser. Choose Use automatic targets to follow profile changes again.')}</p>{error && <p role="alert" className="text-sm text-red-500">{error}</p>}<div className="flex flex-col-reverse gap-2.5 pt-4 sm:flex-row sm:justify-end"><Button variant="outline" type="button" onClick={() => setOpen(false)}>{t('Cancel')}</Button><Button type="submit">{t('Save targets')}</Button></div></form>
    </Dialog>
  </Card>;
};
