import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { mealColors, mealNames, suggestedPlans, type PlanMeal } from "./diet-plan-data";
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
      <header className="flex items-center gap-3"><button type="button" aria-label="Back to diet plans" onClick={() => onSelect(null)} className="grid size-10 place-items-center rounded-full bg-surface"><ArrowLeft size={18} /></button><h2 className="text-xl font-bold">{activePlan.name} plan</h2></header>
      <p className="text-xs text-muted">Sample day · {total(activePlan.id)} · Based on listed portions</p>
      {mealNames.map(meal => {
        const recipe = activePlan.meals[meal], key = `plan:${recipe.name}`, isAdded = Object.hasOwn(added, key);
        const kcal = values[`${activePlan.id}:${meal}`];
        return <article key={meal} className={`grid gap-2 rounded-[20px] p-4 text-on-bright ${mealColors[meal]}`}>
          <div className="flex items-center justify-between gap-3"><h3 className="font-bold">{meal}</h3><strong className="text-xs">{kcal === undefined ? "…" : kcal === null ? "N/A" : `${Math.round(kcal).toLocaleString()} kcal`}</strong></div>
          <p className="text-xs leading-relaxed">{recipe.ingredients.map(item => item.original).join(", ")}</p>
          <button type="button" disabled={isAdded || adding !== null} onClick={() => void onAdd(meal, recipe).catch(() => {})} className="min-h-10 justify-self-start rounded-full bg-canvas px-5 text-xs font-semibold text-white disabled:opacity-70">{isAdded ? "Added ✓" : adding === key ? "Adding…" : `Add ${meal}`}</button>
        </article>;
      })}
    </> : <>
      <div className="grid grid-cols-2 border-b border-line text-center text-sm font-semibold">
        <button type="button" aria-pressed={tab === "suggested"} onClick={() => setTab("suggested")} className={`min-h-11 ${tab === "suggested" ? "border-b-2 border-action text-action" : "text-ink"}`}>Suggested</button>
        <button type="button" aria-pressed={tab === "created"} onClick={() => setTab("created")} className={`min-h-11 ${tab === "created" ? "border-b-2 border-action text-action" : "text-ink"}`}>My plans</button>
      </div>
      {tab === "suggested" ? suggestedPlans.map(item => <button key={item.id} type="button" onClick={() => onSelect(item.id)} className={`flex min-h-[68px] items-center justify-between gap-3 rounded-[20px] p-4 text-left text-on-bright ${item.color}`}>
        <span className="min-w-0"><strong className="block text-[15px]">{item.name}</strong><span className="block text-xs">{item.description}</span></span><span className="flex shrink-0 items-center gap-1 text-xs font-bold">{total(item.id)} <ChevronRight size={16} /></span>
      </button>) : <MyDietPlans onAdd={onAdd} onReview={onReview} added={added} adding={adding} />}
    </>}
  </section>;
};
