import { BackButton } from "../../components/common/BackButton";
import { useEffect, useRef, useState } from "react";
import { Minus, MoreVertical, Plus, X } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { foodDisplayName } from "./food-name";
import { mealColors, mealNames } from "./diet-plan-data";
import type { RecipeDraft } from "./suggested-recipes";
import { useFoodSearchRoute, type FoodSelection } from "./SectionFoodSearch";

export type PlanFood = RecipeDraft["ingredients"][number];
export type NamedPlan = { name: string; category: string | null; meals: Record<string, PlanFood[]>; mealOrder?: string[] };
export type SavedPlan = { id: string; plan: NamedPlan; updatedAt?: string };
export const planColor = (name: string) => mealColors[name as keyof typeof mealColors] ?? "bg-[#c7e5ff]";
export const planMealOrder = (plan: NamedPlan) => {
  const keys = Object.keys(plan.meals);
  const preferred = plan.mealOrder ?? [...mealNames];
  return [...new Set([...preferred.filter(name => keys.includes(name)), ...keys])];
};
const emptyPlan = (): NamedPlan => ({ name: "", category: null, meals: Object.fromEntries(mealNames.map(name => [name, []])), mealOrder: [...mealNames] });
export const planRecipe = (plan: NamedPlan, meal: string): RecipeDraft => ({
  name: `${plan.name} ${meal}`.slice(0, 100), servings: 1, instructions: [], ingredients: plan.meals[meal] ?? [],
});
export const formatKcal = (value: number | null | undefined) => value === undefined ? "Calculating…" : value === null ? "N/A" : `${Math.round(value).toLocaleString()} kcal`;

const formatCal = (value: number | null | undefined) => value === undefined ? "Calculating…" : value === null ? "N/A" : `${Math.round(value).toLocaleString()} Cal`;

type PlanNutrition = { totals: Record<string, number | null>; foods: Record<string, { calories: number | null; servingLabel: string }[]> };
export const usePlanNutrition = (plan: NamedPlan): PlanNutrition => {
  const { api } = useApi();
  const [nutrition, setNutrition] = useState<PlanNutrition>({ totals: {}, foods: {} });
  const key = JSON.stringify(plan);
  useEffect(() => {
    let active = true;
    const current = JSON.parse(key) as NamedPlan;
    const timer = window.setTimeout(() => {
      void Promise.all(Object.keys(current.meals).map(async meal => {
        if (!current.meals[meal].length) return [meal, 0, []] as const;
        try {
          const result = await api.request<{ data: { perServing: { calories: number | null }; ingredients: { nutrients: { calories: number | null }; serving: { label: string } }[] } }>("/recipes/preview", { method: "POST", body: JSON.stringify(planRecipe(current, meal)) });
          return [meal, result.data.perServing.calories, result.data.ingredients.map(item => ({ calories: item.nutrients.calories, servingLabel: item.serving.label }))] as const;
        } catch { return [meal, null, []] as const; }
      })).then(values => {
        if (active) setNutrition({ totals: Object.fromEntries(values.map(([meal, total]) => [meal, total])),
          foods: Object.fromEntries(values.map(([meal, , foods]) => [meal, [...foods]])) });
      });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [api, key]);
  return nutrition;
};
export const usePlanTotals = (plan: NamedPlan) => usePlanNutrition(plan).totals;

export const CustomDietPlan = ({ initial, onClose, onSaved }: {
  initial?: SavedPlan; onClose: () => void; onSaved: (plan: SavedPlan) => void;
}) => {
  const { api } = useApi();
  const openFoodSearch = useFoodSearchRoute();
  const [plan, setPlan] = useState<NamedPlan>(() => initial?.plan ?? emptyPlan());
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [foodMenu, setFoodMenu] = useState<{ meal: string; index: number; quantity: string } | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const { totals, foods: foodNutrition } = usePlanNutrition(plan);
  const values = Object.keys(plan.meals).map(meal => plan.meals[meal].length ? totals[meal] : 0);
  const total = values.some(value => value == null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const updateFoods = (meal: string, update: (items: PlanFood[]) => PlanFood[]) => {
    setPlan(current => ({ ...current, meals: { ...current.meals, [meal]: update(current.meals[meal]) } })); setError("");
  };
  const addFood = (meal: string, selection: FoodSelection) => {
    updateFoods(meal, items => [...items, { original: selection.food.name.slice(0, 200), foodId: selection.food.id, servingId: selection.servingId, quantity: selection.quantity }]);
  };
  const addCategory = (name: string) => {
    const clean = name.trim();
    if (!clean || clean.length > 40 || Object.hasOwn(Object.prototype, clean) || Object.keys(plan.meals).some(key => key.toLowerCase() === clean.toLowerCase())) {
      setError("Enter a unique category name."); return;
    }
    if (Object.keys(plan.meals).length >= 12) { setError("You can add up to 12 categories."); return; }
    setPlan(current => {
      const order = planMealOrder(current);
      const dinner = order.indexOf("Dinner");
      const lunch = order.indexOf("Lunch");
      const index = /^pre[ -]/i.test(clean) ? 0 : /^post[ -]/i.test(clean) ? Math.max(0, lunch + 1) : dinner < 0 ? order.length : dinner;
      order.splice(index, 0, clean);
      return { ...current, meals: { ...current.meals, [clean]: [] }, mealOrder: order };
    });
    setCategoryOpen(false); setCategoryName(""); setError("");
  };
  const save = async () => {
    if (savingRef.current) return;
    if (!plan.name.trim() || !Object.values(plan.meals).some(items => items.length) || Object.values(plan.meals).flat().some(item => !Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > 5000)) {
      setError("Add at least one food and enter valid quantities."); return;
    }
    savingRef.current = true; setSaving(true); setError("");
    try {
      const result = await api.request<{ data: SavedPlan }>(initial ? `/diet-plan/plans/${encodeURIComponent(initial.id)}` : "/diet-plan/plans", {
        method: initial ? "PUT" : "POST", body: JSON.stringify({ ...plan, name: plan.name.trim() }),
      });
      onSaved(result.data);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save your plan."); }
    finally { savingRef.current = false; setSaving(false); }
  };
  return <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }} title={initial ? "Edit plan" : "New plan"} page hideHeader
    className="meal-picker-page !overflow-hidden !p-0 max-md:!p-0" contentClassName="!mt-0 h-full min-h-0 !max-w-none">
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[480px] flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-4">
    <div className="grid gap-3">
      <header className="flex min-h-11 items-center gap-3">
        <BackButton onClick={onClose} disabled={saving} />
        <h2 className="text-xl font-bold">{initial ? "Edit plan" : "New plan"}</h2>
      </header>
      <label className="grid gap-1.5 text-xs text-muted">Plan name
        <input aria-label="Plan name" value={plan.name} maxLength={100} onChange={event => setPlan(current => ({ ...current, name: event.target.value }))} placeholder="e.g. My summer cut" className="min-h-12 w-full bg-surface px-3 text-base font-semibold text-ink outline-none placeholder:text-muted focus:outline-1 focus:outline-accent" />
      </label>
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[16px] font-bold">Meals</h3>
          {Object.keys(plan.meals).length < 12 && <button type="button" aria-label="Add category" onClick={() => { setError(""); setCategoryOpen(true); }} className="grid size-10 place-items-center text-ink hover:bg-surface"><Plus size={20} /></button>}
        </div>
        {planMealOrder(plan).map(meal => <article key={meal} className="overflow-hidden bg-surface text-ink">
          <div className="flex min-h-[56px] items-center justify-between gap-3 px-3 py-2">
            <div className="min-w-0"><h3 className="break-words text-[15px] font-bold">{meal}</h3><p className="text-xs text-muted">{formatCal(plan.meals[meal].length ? totals[meal] : 0)}</p></div>
            {plan.meals[meal].length < 30 && <button type="button" aria-label={`Add food to ${meal}`} onClick={() => openFoodSearch({
              context: `Diet plan · ${meal}`, multiple: true, maxItems: 30 - plan.meals[meal].length,
              onBack: () => {}, onSelect: selection => addFood(meal, selection),
            })} className="grid size-10 shrink-0 place-items-center bg-action text-on-bright"><Plus size={19} /></button>}
          </div>
          {plan.meals[meal].map((item, index) => {
            const info = foodNutrition[meal]?.[index];
            const unit = info?.servingLabel ?? item.servingId;
            const amount = ["g", "ml", "kg", "oz", "lb"].includes(unit) ? `${item.quantity} ${unit}` : `${item.quantity} × ${unit}`;
            return <div key={`${item.foodId}-${index}`} className="flex min-w-0 items-center gap-2 border-t border-line px-3 py-2">
              <div className="min-w-0 flex-1"><p className="break-words text-[13px] font-semibold">{item.original}</p><p className="text-[11px] text-muted">{amount}</p></div>
              <span className="shrink-0 text-xs font-semibold">{formatCal(info?.calories)}</span>
              <button type="button" aria-label={`Options for ${item.original} in ${meal}`} onClick={() => setFoodMenu({ meal, index, quantity: String(item.quantity) })} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5"><MoreVertical size={16} /></button>
            </div>;
          })}
        </article>)}
      {error && !categoryOpen && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
    </div>
      <footer className="grid shrink-0 gap-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="flex justify-between text-sm font-semibold"><span>Plan total</span><span>{formatCal(total)}</span></div>
        <button type="button" disabled={saving || !plan.name.trim()} onClick={() => void save()} className="min-h-12 bg-action px-5 text-sm font-bold text-on-bright disabled:bg-accent-soft disabled:text-accent">{saving ? "Saving…" : "Save plan"}</button>
      </footer>
    </div>
    <Dialog open={foodMenu !== null} onOpenChange={open => { if (!open) setFoodMenu(null); }} title="Edit food" popup squarePopup hideHeader
      className="meal-picker-page plan-food-sheet min-w-0 overflow-x-hidden !rounded-none !border-0 !bg-surface !text-ink" contentClassName="!mt-0 min-w-0 w-full">
      {foodMenu && (() => {
        const item = plan.meals[foodMenu.meal][foodMenu.index];
        if (!item) return null;
        const info = foodNutrition[foodMenu.meal]?.[foodMenu.index];
        const unit = info?.servingLabel ?? item.servingId;
        const valid = /^\d+(?:\.\d{1,6})?$/.test(foodMenu.quantity) && Number(foodMenu.quantity) > 0 && Number(foodMenu.quantity) <= 5000;
        const adjust = (delta: number) => setFoodMenu({ ...foodMenu, quantity: String(Math.max(0.000001, Math.min(5000, Number((Number(foodMenu.quantity || 0) + delta).toFixed(6))))) });
        const step = ["g", "ml"].includes(item.servingId) ? 1 : 0.5;
        const energy = info?.calories != null && item.quantity > 0 && valid ? info.calories * Number(foodMenu.quantity) / item.quantity : null;
        return <form className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-3" onSubmit={event => {
          event.preventDefault();
          if (!valid) return;
          updateFoods(foodMenu.meal, rows => rows.map((row, index) => index === foodMenu.index ? { ...row, quantity: Number(foodMenu.quantity) } : row));
          setFoodMenu(null);
        }}>
          <header className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold">Edit food</h2>
            <button type="button" aria-label="Close" onClick={() => setFoodMenu(null)} className="grid size-9 shrink-0 place-items-center text-muted"><X size={18} /></button>
          </header>
          <div className="bg-soft px-3 py-2.5">
            <strong className="block break-words text-base">{foodDisplayName(item.original).name}</strong>
            <p className="mt-1 text-xs text-muted">{foodMenu.meal}</p>
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
            <label htmlFor="plan-food-quantity" className="text-sm font-semibold">Quantity</label>
            <div className="grid min-h-14 w-full min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-1 bg-canvas p-1">
              <button type="button" aria-label="Decrease quantity" onClick={() => adjust(-step)} disabled={Number(foodMenu.quantity) <= step} className="grid size-11 shrink-0 place-items-center bg-soft disabled:opacity-40"><Minus size={18} /></button>
              <div className="flex min-w-0 items-baseline justify-center gap-1">
                <input id="plan-food-quantity" inputMode="decimal" type="text" value={foodMenu.quantity} onChange={event => setFoodMenu({ ...foodMenu, quantity: event.target.value })} style={{ width: `${Math.max(1, foodMenu.quantity.length)}ch` }} className="min-w-0 max-w-[65%] bg-transparent text-center text-lg font-bold outline-none" />
                <span className="max-w-[35%] truncate text-sm text-muted" title={unit}>{unit}</span>
              </div>
              <button type="button" aria-label="Increase quantity" onClick={() => adjust(step)} className="grid size-11 shrink-0 place-items-center bg-soft"><Plus size={18} /></button>
            </div>
            {!valid && <p className="text-xs text-red-400">Enter a quantity greater than 0 and up to 5,000.</p>}
            <p className="text-xs text-muted">Energy · {energy === null ? "N/A" : formatCal(energy)}</p>
          </div>
          <button type="submit" disabled={!valid} className="min-h-12 bg-action text-sm font-bold text-on-bright disabled:opacity-50">Save quantity</button>
          <button type="button" onClick={() => { updateFoods(foodMenu.meal, rows => rows.filter((_, index) => index !== foodMenu.index)); setFoodMenu(null); }} className="min-h-11 bg-soft text-sm font-semibold text-ink">Remove food</button>
        </form>;
      })()}
    </Dialog>
    <Dialog open={categoryOpen} onOpenChange={setCategoryOpen} title="New category" popup>
      <form className="grid gap-3" onSubmit={event => { event.preventDefault(); addCategory(categoryName); }}>
        <input aria-label="Category name" value={categoryName} maxLength={40} onChange={event => { setCategoryName(event.target.value); setError(""); }} placeholder="e.g. Pre-workout" className="min-h-12 rounded-full border border-action bg-canvas px-4 text-sm" />
        <div className="flex flex-wrap gap-2">{["Pre-workout", "Post-workout"].filter(name => !Object.keys(plan.meals).some(key => key.toLowerCase() === name.toLowerCase())).map(name => <button key={name} type="button" onClick={() => setCategoryName(name)} className="min-h-10 rounded-full bg-canvas px-4 text-xs font-semibold">{name}</button>)}</div>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={!categoryName.trim()} className="min-h-12 rounded-full bg-action text-sm font-bold text-on-bright disabled:opacity-50">Add category</button>
        <button type="button" onClick={() => { setCategoryOpen(false); setError(""); }} className="min-h-11 rounded-full bg-canvas text-sm font-semibold">Cancel</button>
      </form>
    </Dialog>
  </Dialog>;
};
