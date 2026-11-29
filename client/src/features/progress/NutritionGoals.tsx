import { notify } from "../../lib/notifications";
import { ProfileButton } from "../auth/ProfileButton";
import { estimateNutrition } from "./nutrition-estimates";
import { useState, type FormEvent } from "react";
import { Settings2 } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Card, CardHeader, CardTitle, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { Field } from "../../components/common/Field";
import { Link } from "react-router-dom";

const fields = [
  { key: "calories", label: "Calories", unit: "kcal", color: "#fc4c02" },
  { key: "protein", label: "Protein", unit: "g", color: "#8b5cf6" },
  { key: "carbs", label: "Carbs", unit: "g", color: "#e5a118" },
  { key: "fat", label: "Fat", unit: "g", color: "#ec4899" },
  { key: "fibre", label: "Fibre", unit: "g", color: "#34a76d" },
  { key: "waterMl", label: "Water", unit: "ml", color: "#3599e8" },
] as const;
type Nutrient = (typeof fields)[number]["key"];
type Goals = Partial<Record<Nutrient, number>>;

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
  const { user } = useApi();
  const suggested = estimateNutrition(user);
  const storageKey = `laurdo.nutrition-goals.${user?.id ?? "guest"}`;
  const [goals, setGoals] = useState<Goals>(() => readGoals(storageKey));
  const [draft, setDraft] = useState<Partial<Record<Nutrient, string>>>({});
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = () => {
    setDraft(Object.fromEntries(fields.map(({ key }) => [key, goals[key]?.toString() ?? ""])));
    setError(null); setOpen(true);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    const next = Object.fromEntries(fields.flatMap(({ key }) => draft[key]?.trim() ? [[key, Number(draft[key])]] : []));
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setGoals(next); setOpen(false);
      notify.success("Daily nutrition targets saved on this device.");
    } catch { setError("Could not save goals. Check that browser storage is available."); notify.error("Could not save nutrition targets on this device."); }
  };
  return <Card className="mt-5 nutrition-targets-card">
    <CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><div><CardTitle>Your daily nutrition</CardTitle></div><Button variant="outline" size="sm" onClick={edit}><Settings2 size={15} />{Object.keys(goals).length ? "Edit targets" : "Set targets"}</Button></div></CardHeader>
    <CardContent><div className="nutrition-budget-grid">{fields.map((field) => {
      const amount = intake[field.key];
      const goal = goals[field.key];
      const percent = goal ? Math.min(100, Math.max(0, amount / goal * 100)) : 0;
      const energy = field.key === "calories";
      const circumference = 2 * Math.PI * 58;
      return <div key={field.key} className={energy ? "nutrition-energy-budget" : `nutrition-macro-budget nutrient-${field.key}`}>
        {energy ? <><div className="nutrition-budget-ring" role="img" aria-label={`Calories: ${amount} kcal logged${goal ? ` of ${goal}` : ""}`}><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="58" fill="none" stroke="var(--soft)" strokeWidth="9" /><circle cx="70" cy="70" r="58" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} transform="rotate(-90 70 70)" /></svg><div><strong>{Math.round(goal ? Math.abs(goal - amount) : amount).toLocaleString()}</strong><span>{goal ? amount > goal ? "kcal above target" : "kcal remaining" : "kcal logged"}</span></div></div><div className="nutrition-energy-ledger"><div><span>Consumed</span><strong>{amount.toLocaleString()}<small>kcal</small></strong></div><div><span>Daily target</span>{goal ? <strong>{goal.toLocaleString()}<small>kcal</small></strong> : <button type="button" onClick={edit}>Set target</button>}</div></div></> : <><div className="nutrition-budget-label"><span style={{ background: field.color }} /><h3>{field.label}</h3></div><p className="nutrition-budget-amount"><strong>{Number(amount.toFixed(1)).toLocaleString()}</strong><span>{goal ? `/ ${goal.toLocaleString()}` : ""} {field.unit}</span></p><div className="nutrition-budget-track" role="progressbar" aria-label={field.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={`${amount} ${field.unit} logged${goal ? ` of ${goal}` : ", no target set"}`}><span style={{ width: `${percent}%`, background: field.color }} /></div>{goal ? <p className="nutrition-budget-remaining">{Number(Math.abs(goal - amount).toFixed(1)).toLocaleString()} {field.unit} {amount > goal ? "above target" : "remaining"}</p> : <button type="button" className="nutrition-budget-add" onClick={edit}>Set target</button>}</>}
      </div>;
    })}</div>
      <details className="nutrition-suggestions"><summary>Suggested daily targets<span>Based on your profile</span></summary><div className="nutrition-suggestions-body">
        <div className="nutrition-suggestions-heading"><div><h3>Suggested for you</h3><p>{suggested ? "Daily maintenance estimates from your measurements and activity level." : "Complete your profile to get personalised daily estimates."}</p></div>{suggested ? <Button variant="outline" size="sm" onClick={() => { setDraft(Object.fromEntries(fields.map(({ key }) => [key, String(suggested[key])]))); setError(null); setOpen(true); }}>Review suggestions</Button> : <ProfileButton showLabel />}</div>
        {suggested ? <><div className="nutrition-suggestion-values">{fields.map((field) => <div key={field.key}><span>{field.label}</span><strong>{suggested[field.key].toLocaleString()} <small>{field.unit}</small></strong></div>)}</div><p className="nutrition-suggestion-note">These estimates maintain your current weight; they do not calculate a diet for your 90-day weight goal. Review and edit before saving. <a href="https://www.nationalacademies.org/read/26818/chapter/7" target="_blank" rel="noreferrer">About energy estimates</a></p></> : <p className="nutrition-suggestion-note">Required: height, weight, age (19+), sex for calculation, and typical activity level. You can also set targets manually.</p>}
      </div></details>
    </CardContent>
    <Dialog className="nutrition-target-dialog" open={open} onOpenChange={setOpen} title="Your daily targets" description="Choose your own goals. Leave a field blank to remove its target.">
      <form onSubmit={save} className="space-y-4"><div className="nutrition-estimate-panel"><h3 className="text-sm font-semibold">Suggested from your profile</h3>{suggested ? <><p className="mt-2 text-xs leading-5 text-muted">About {suggested.calories.toLocaleString()} kcal/day to maintain your current weight. Includes protein, carbs, fat, fibre, and fluids.</p><Button className="mt-3" variant="outline" type="button" onClick={() => setDraft(Object.fromEntries(fields.map(({ key }) => [key, String(suggested[key])])))}>Use suggested targets</Button></> : <p className="mt-2 text-xs leading-5 text-muted">Add your height and weight in your <Link className="underline" to="/profile" onClick={() => setOpen(false)}>profile</Link> to get a suggested daily calorie target. You’ll also need your age (19 or older), sex used for the calculation, and typical activity level.</p>}<details className="mt-3 text-xs text-muted"><summary className="cursor-pointer">How estimates work</summary><p className="mt-2 leading-5">Maintenance calories use the <a className="underline" href="https://www.nationalacademies.org/read/26818/chapter/7" target="_blank" rel="noreferrer">2023 adult energy equations</a>. Our starting split is 20% protein, 50% carbs, and 30% fat within adult reference ranges, with 14 g fibre per 1,000 kcal. Fluids are a baseline beverage target, excluding water in food; exercise and heat can increase needs. These are editable estimates for adults, not a prescription, and exclude pregnancy and breastfeeding. <a className="underline" href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html" target="_blank" rel="noreferrer">Nutrient references</a></p></details></div><div className="grid grid-cols-2 gap-4">{fields.map((field) => <Field key={field.key} label={`${field.label} (${field.unit})`} type="number" inputMode="decimal" min="0.1" step="0.1" value={draft[field.key] ?? ""} placeholder="No target" onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} />)}</div><p className="text-xs leading-5 text-muted">These targets are saved for your account on this browser. They apply to every daily log.</p>{error && <p role="alert" className="text-sm text-red-500">{error}</p>}<div className="nutrition-target-actions"><Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Save targets</Button></div></form>
    </Dialog>
  </Card>;
};
