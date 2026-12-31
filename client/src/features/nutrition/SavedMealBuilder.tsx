import { createRequestId } from "../../lib/uuid";
import { BackButton } from "../../components/common/BackButton";
import { useRef, useState } from "react";
import { MoreVertical } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Dialog } from "../../components/ui/dialog";
import { foodDisplayName } from "./food-name";
import type { Food } from "./FoodSearch";
import type { Recipe } from "./RecipeFlow";
import { SectionFoodDetail, SectionFoodSearch } from "./SectionFoodSearch";

type Serving = { id: string; label: string; grams: number | null; ml: number | null };
type SelectedFood = { food: Food; serving: Serving; quantity: number; calories: number | null };

const formatCalories = (value: number | null) => value === null ? "N/A" : `${Math.round(value).toLocaleString()} Cal`;
const servingCaption = (serving: Serving, quantity: number) =>
  ["g", "ml", "kg", "oz", "lb"].includes(serving.label) ? `${quantity} ${serving.label}` :
    `${quantity === 1 ? "" : `${quantity} × `}${serving.label}`;

export const SavedMealBuilder = ({ onBack, onSaved }: { onBack: () => void; onSaved: (meal: Recipe) => void }) => {
  const { api } = useApi();
  const [name, setName] = useState("");
  const [foods, setFoods] = useState<SelectedFood[]>([]);
  const [saving, setSaving] = useState(false);
  const [detailIndex, setDetailIndex] = useState<number | null>(null);
  const [editingFood, setEditingFood] = useState<number | null>(null);
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const savingRef = useRef(false);

  const knownCalories = foods.reduce((total, item) => total + (item.calories ?? 0), 0);
  const partial = foods.some(item => item.calories === null);

  const save = async () => {
    if (!name.trim() || !foods.length) { setError("Enter a meal name and add at least one food."); return; }
    if (savingRef.current) return;
    savingRef.current = true; setSaving(true); setError(""); requestId.current ??= createRequestId();
    try {
      const result = await api.request<{ data: Recipe }>("/recipes", { method: "POST", body: JSON.stringify({
        name: name.trim(), kind: "saved_meal", servings: 1, instructions: [], requestId: requestId.current,
        ingredients: foods.map(item => ({ original: foodDisplayName(item.food.name, item.food.brand).name.slice(0, 200), foodId: item.food.id, servingId: item.serving.id, quantity: item.quantity })),
      }) });
      onSaved(result.data);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save this meal."); }
    finally { savingRef.current = false; setSaving(false); }
  };

  if (detailIndex !== null && foods[detailIndex]) {
    const item = foods[detailIndex];
    return <SectionFoodDetail food={item.food} context="Saved meal" initialServing={{ id: item.serving.id, quantity: item.quantity }}
      onBack={() => setDetailIndex(null)} onSelect={selection => {
        const serving = selection.servings.find(option => option.id === selection.servingId);
        if (!serving) return;
        setFoods(current => current.map((row, index) => index === detailIndex ? { food: selection.food, serving, quantity: selection.quantity, calories: selection.calories } : row));
        requestId.current = null; setDetailIndex(null);
      }} />;
  }
  return <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto flex w-full max-w-[450px] min-h-full flex-col gap-3 px-4 pt-4 pb-5">
        <header className="flex min-h-11 items-center gap-3"><BackButton onClick={onBack} /><h2 className="text-xl font-bold">New meal</h2></header>
        <label className="grid gap-1.5 text-xs text-muted">Meal name<input aria-label="Meal name" maxLength={100} value={name} onChange={event => { setName(event.target.value); requestId.current = null; }} placeholder="e.g. Morning routine" className="min-h-12 w-full bg-surface px-3 text-base font-semibold text-ink outline-none focus:outline-1 focus:outline-accent placeholder:text-muted" /></label>
        <section className="grid gap-2" aria-label="Add foods"><h3 className="text-[15px] font-bold">Add foods</h3>
          {foods.length < 30 ? <SectionFoodSearch inline context="Saved meal" addedFoodIds={foods.map(item => item.food.id)} onBack={() => {}} onSelect={selection => {
            const serving = selection.servings.find(item => item.id === selection.servingId);
            if (!serving) return;
            setFoods(current => [...current, { food: selection.food, serving, quantity: selection.quantity, calories: selection.calories }]);
            requestId.current = null;
          }} /> : <p className="text-xs text-muted">This meal has reached the 30 food limit.</p>}
        </section>
        <section className="grid gap-2" aria-label="Foods in this meal"><div className="flex items-center justify-between"><h3 className="text-[15px] font-bold">In this meal</h3><span className="text-xs text-muted">{foods.length} {foods.length === 1 ? "food" : "foods"}</span></div>
          {foods.length ? <div className="grid gap-2">{foods.map((item, index) => <div key={`${item.food.id}-${index}`} className="flex min-w-0 items-center gap-2 bg-surface p-2 text-xs">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center bg-accent-soft font-semibold text-accent">{foodDisplayName(item.food.name, item.food.brand).name.slice(0, 2)}</span>
            <button type="button" onClick={() => setDetailIndex(index)} className="min-w-0 flex-1 text-left"><strong className="block break-words text-[13px]">{foodDisplayName(item.food.name, item.food.brand).name}</strong><span className="block text-[11px] text-muted">{servingCaption(item.serving, item.quantity)}</span></button>
            <span className="shrink-0 font-semibold">{formatCalories(item.calories)}</span>
            <button type="button" aria-label={`Options for ${item.food.name}`} onClick={() => { setError(""); setEditingFood(index); }} className="grid size-9 shrink-0 place-items-center hover:bg-soft"><MoreVertical size={17} /></button>
          </div>)}</div> : <p className="mt-2 text-xs">No foods yet. Add some below.</p>}
        </section>
        {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      </div>
    </div>
    <Dialog open={editingFood !== null} onOpenChange={open => { if (!open) setEditingFood(null); }} title="Food options" popup contentClassName="!mt-4">
      {editingFood !== null && foods[editingFood] && <div className="grid gap-2">
        <p className="break-words pb-1 text-sm text-muted">{foodDisplayName(foods[editingFood].food.name, foods[editingFood].food.brand).name}</p>
        <button type="button" onClick={() => { setDetailIndex(editingFood); setEditingFood(null); }} className="min-h-12 rounded-full bg-canvas text-sm font-semibold text-ink">Edit</button>
        <button type="button" onClick={() => { setFoods(current => current.filter((_, index) => index !== editingFood)); requestId.current = null; setEditingFood(null); }} className="min-h-12 rounded-full bg-canvas text-sm font-semibold text-ink">Remove</button>
        <button type="button" onClick={() => setEditingFood(null)} className="min-h-12 rounded-full bg-canvas text-sm font-semibold text-ink">Cancel</button>
      </div>}
    </Dialog>
    <footer className="shrink-0 bg-canvas px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex w-full max-w-[418px] items-center gap-3 border-t border-line pt-3">
        <div className="flex-1"><span className="block text-xs text-muted">Meal total</span><strong className="text-xl">{formatCalories(foods.length && partial ? null : knownCalories)}</strong></div>
        <button type="button" disabled={saving} onClick={() => void save()} className="min-h-12 flex-1 bg-action px-4 text-sm font-bold text-on-bright disabled:opacity-50">{saving ? "Saving…" : "Save meal"}</button>
      </div>
    </footer>
  </div>;
};
