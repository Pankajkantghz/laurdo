import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { mealNames, suggestedPlans, type PlanMeal } from "./diet-plan-data";
import { MyDietPlans } from "./MyDietPlans";
import type { RecipeDraft } from "./suggested-recipes";

const planCalories = new Map<string, Promise<number | null>>();

export const DietPlanView = ({ onAdd, onReview, added, adding, selected, onSelect }: {
  onAdd: (meal: string, recipe: RecipeDraft) => Promise<void>;
  onReview: (meal: PlanMeal, text: string) => void;
  added: Record<string, number | null>; adding: string | null;
  selected: string | null; onSelect: (id: string | null) => void;
}) => {
  const { api } = useApi();
  const [tab, setTab] = useState<"suggested" | "created">("suggested");
  const [values, setValues] = useState<Record<string, number | null>>({});
  const [addError, setAddError] = useState("");
  const activePlan = suggestedPlans.find(item => item.id === selected);

  useEffect(() => {
    if (tab !== "suggested") return;
    let active = true;
    const plans = activePlan ? [activePlan] : suggestedPlans;
    const load = async () => {
      await Promise.all(plans.flatMap(item => mealNames.map(async meal => {
        const key = `${item.id}:${meal}`;
        let request = planCalories.get(key);
        if (!request) {
          request = api.request<{ data: { perServing: { calories: number | null } } }>("/recipes/preview", { method: "POST", body: JSON.stringify(item.meals[meal]) })
            .then(result => result.data.perServing.calories).catch(() => { planCalories.delete(key); return null; });
          planCalories.set(key, request);
        }
        const value = await request;
        if (active) setValues(current => ({ ...current, [key]: value }));
      })));
    };
    if (plans.some(item => mealNames.some(meal => values[`${item.id}:${meal}`] === undefined))) void load();
    return () => { active = false; };
  // Cached values are reused when navigating between plans.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, tab, selected]);
  const total = (id: string) => {
    const amounts = mealNames.map(meal => values[`${id}:${meal}`]);
    if (amounts.some(value => value === undefined)) return "Calculating…";
    if (amounts.some(value => value === null)) return "N/A";
    return `${Math.round(amounts.reduce<number>((sum, value) => sum + (value ?? 0), 0)).toLocaleString()} kcal`;
  };
  return <section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3" aria-label="Diet plan">
    {activePlan ? <>
      <header className="flex items-center gap-3"><BackButton onClick={() => { setAddError(""); onSelect(null); }} label="Back to diet plans" /><h2 className="text-xl font-bold">{activePlan.name} plan</h2></header>
      <p className="text-xs text-muted">Sample day · {total(activePlan.id)} · Based on listed portions</p>
      {mealNames.map(meal => {
        const recipe = activePlan.meals[meal], key = `plan:${recipe.name}`, isAdded = Object.hasOwn(added, key);
        const kcal = values[`${activePlan.id}:${meal}`];
        return <article key={meal} className="grid gap-2.5 bg-surface p-4 text-ink">
          <div className="flex items-center justify-between gap-3"><h3 className="font-bold">{meal}</h3><strong className="text-sm text-accent">{kcal === undefined ? "…" : kcal === null ? "N/A" : `${Math.round(kcal).toLocaleString()} kcal`}</strong></div>
          <p className="text-sm leading-relaxed text-muted">{recipe.ingredients.map(item => item.original).join(", ")}</p>
          <button type="button" disabled={isAdded || adding !== null} onClick={() => { setAddError(""); void onAdd(meal, recipe).catch(err => setAddError(err instanceof Error ? err.message : "Could not add meal.")); }} className="min-h-10 w-full bg-action px-4 text-sm font-semibold text-on-bright disabled:opacity-70">{isAdded ? "Added ✓" : adding === key ? "Adding…" : `Add ${meal}`}</button>
        </article>;
      })}
      {addError && <p role="alert" className="text-sm text-red-400">{addError}</p>}
    </> : <>
      <div className="grid grid-cols-2 gap-1 bg-surface p-1 text-center text-sm font-semibold">
        <button type="button" aria-pressed={tab === "suggested"} onClick={() => setTab("suggested")} className={`min-h-11 ${tab === "suggested" ? "bg-action text-on-bright" : "text-muted"}`}>Suggested</button>
        <button type="button" aria-pressed={tab === "created"} onClick={() => setTab("created")} className={`min-h-11 ${tab === "created" ? "bg-action text-on-bright" : "text-muted"}`}>My plans</button>
      </div>
      {tab === "suggested" ? suggestedPlans.map(item => <button key={item.id} type="button" onClick={() => onSelect(item.id)} className="flex min-h-[68px] items-center justify-between gap-3 bg-surface p-4 text-left text-ink hover:bg-soft">
        <span className="min-w-0"><strong className="block text-[15px]">{item.name}</strong><span className="block text-xs text-muted">{item.description}</span></span><span className="flex shrink-0 items-center gap-1 text-sm font-bold">{total(item.id)} <ChevronRight size={16} /></span>
      </button>) : <MyDietPlans onAdd={onAdd} onReview={onReview} added={added} adding={adding} />}
    </>}
  </section>;
};
