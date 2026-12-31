import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { CustomDietPlan, formatKcal, planMealOrder, planRecipe, usePlanTotals, type NamedPlan, type SavedPlan } from "./CustomDietPlan";
import type { DietPlan, PlanMeal } from "./diet-plan-data";
import type { RecipeDraft } from "./suggested-recipes";

type StoredPlan = { id: string; plan: NamedPlan | DietPlan; updatedAt: string };
const isNamed = (plan: NamedPlan | DietPlan): plan is NamedPlan => "meals" in plan;

const PlanListCard = ({ item, recent, onOpen }: { item: SavedPlan; recent: boolean; onOpen: () => void }) => {
  const totals = usePlanTotals(item.plan);
  const values = Object.keys(item.plan.meals).map(name => totals[name]);
  const total = values.some(value => value == null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return <button type="button" onClick={onOpen} className="flex min-h-[68px] min-w-0 items-center justify-between gap-3 bg-surface p-4 text-left text-ink hover:bg-soft">
    <span className="min-w-0"><strong className="block break-words text-[15px]">{item.plan.name}</strong><span className="block text-xs text-muted">{recent && "Just saved · "}{values.length} categories · {formatKcal(total)}</span></span><ChevronRight size={17} className="shrink-0" />
  </button>;
};

const PlanDetail = ({ item, onBack, onEdit, onAdd, added, adding }: {
  item: SavedPlan; onBack: () => void; onEdit: () => void; onAdd: (meal: string, recipe: RecipeDraft) => Promise<void>;
  added: Record<string, number | null>; adding: string | null;
}) => {
  const totals = usePlanTotals(item.plan);
  const [error, setError] = useState("");
  const values = Object.keys(item.plan.meals).map(name => totals[name]);
  const total = values.some(value => value == null) ? null : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return <Dialog open onOpenChange={open => { if (!open) onBack(); }} title={item.plan.name} page hideHeader
    className="meal-picker-page !overflow-hidden !p-0" contentClassName="!mt-0 h-full min-h-0 !max-w-none">
    <div className="mx-auto flex h-full min-h-0 w-full max-w-[450px] flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-4">
    <div className="grid gap-3">
      <header className="flex min-h-11 items-center gap-3">
        <BackButton onClick={onBack} />
        <h2 className="min-w-0 break-words text-xl font-bold">{item.plan.name}</h2>
      </header>
      <p className="text-xs text-muted">{values.length} categories · {formatKcal(total)}</p>
      {planMealOrder(item.plan).map(meal => {
        const foods = item.plan.meals[meal];
        const recipe = planRecipe(item.plan, meal);
        const isAdded = Object.hasOwn(added, `plan:${recipe.name}`);
        return <article key={meal} className="grid gap-2.5 bg-surface p-4 text-ink">
          <div className="flex items-center justify-between gap-2"><h3 className="font-bold">{meal}</h3><strong className="text-sm text-accent">{formatKcal(totals[meal])}</strong></div>
          <p className="break-words text-sm text-muted">{foods.length ? foods.map(food => food.original).join(", ") : "No foods yet"}</p>
          {!!foods.length && <button type="button" disabled={isAdded || adding !== null} onClick={() => { setError(""); void onAdd(meal, recipe).catch(err => setError(err instanceof Error ? err.message : "Could not add meal.")); }} className="min-h-10 w-full bg-action px-4 text-sm font-semibold text-on-bright disabled:opacity-70">{isAdded ? "Added ✓" : `Add ${meal}`}</button>}
        </article>;
      })}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    </div>
    </div>
    <footer className="shrink-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
      <button type="button" onClick={onEdit} className="min-h-12 w-full bg-action text-sm font-bold text-on-bright">Edit plan</button>
    </footer>
    </div>
  </Dialog>;
};

export const MyDietPlans = ({ onAdd, onReview, added, adding }: {
  onAdd: (meal: string, recipe: RecipeDraft) => Promise<void>; onReview: (meal: PlanMeal, text: string) => void;
  added: Record<string, number | null>; adding: string | null;
}) => {
  const { api } = useApi();
  const [plans, setPlans] = useState<StoredPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<SavedPlan | "new" | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [recent, setRecent] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    api.request<{ data: StoredPlan[] }>("/diet-plan/plans").then(result => { if (active) setPlans(result.data); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load plans."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, reload]);
  const selected = plans.find(item => item.id === detail);
  const saved = (item: SavedPlan) => {
    setPlans(current => [{ ...item, updatedAt: new Date().toISOString() }, ...current.filter(row => row.id !== item.id)]);
    setRecent(item.id); setEditing(null); setDetail(null);
  };
  if (editing) return <CustomDietPlan key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={saved} />;
  if (selected && isNamed(selected.plan)) return <PlanDetail item={{ id: selected.id, plan: selected.plan }} onBack={() => setDetail(null)} onEdit={() => setEditing({ id: selected.id, plan: selected.plan as NamedPlan })} onAdd={onAdd} added={added} adding={adding} />;
  return <div className="flex min-h-[min(560px,70dvh)] min-w-0 flex-col gap-3">
    {loading ? <p role="status" className="text-xs text-muted">Loading your plans…</p> : error ? <div className="grid gap-2"><p role="alert" className="text-sm text-red-400">{error}</p><button type="button" onClick={() => setReload(value => value + 1)} className="min-h-11 rounded-full bg-surface">Try again</button></div>
      : !plans.length ? <div className="grid flex-1 place-content-center text-center"><h3 className="text-lg font-bold">No plans yet</h3><p className="mt-1 text-xs text-muted">Create your own diet plan.</p></div>
      : plans.map(item => isNamed(item.plan) ? <PlanListCard key={item.id} item={{ id: item.id, plan: item.plan }} recent={recent === item.id} onOpen={() => setDetail(item.id)} />
        : <div key={item.id} className="grid gap-2 rounded-[20px] bg-surface p-4"><strong>Previous plan</strong>{(Object.entries(item.plan) as [PlanMeal, string][]).filter(([, text]) => text).map(([meal, text]) => <button key={meal} type="button" onClick={() => onReview(meal, text)} className="text-left text-xs text-action">{meal} · Review and add</button>)}</div>)}
    <button type="button" onClick={() => setEditing("new")} className="mt-auto min-h-12 bg-action px-5 text-sm font-bold text-on-bright">+ Create new plan</button>
  </div>;
};
