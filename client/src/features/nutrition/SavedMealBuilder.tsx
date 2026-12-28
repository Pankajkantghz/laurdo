import { useRef, useState } from "react";
import { ArrowLeft, MoreVertical } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Dialog } from "../../components/ui/dialog";
import { foodDisplayName } from "./food-name";
import type { Food } from "./FoodSearch";
import type { Recipe } from "./RecipeFlow";
import { FoodSearchButton, SectionFoodDetail, SectionFoodSearch } from "./SectionFoodSearch";

type Serving = { id: string; label: string; grams: number | null; ml: number | null };
type SelectedFood = { food: Food; serving: Serving; quantity: number; calories: number | null };

const formatCalories = (value: number | null) => value === null ? "N/A" : `${Math.round(value).toLocaleString()} Cal`;
const servingCaption = (serving: Serving, quantity: number) =>
  ["g", "ml", "kg", "oz", "lb"].includes(serving.label) ? `${quantity} ${serving.label}` :
    `${quantity === 1 ? "" : `${quantity} × `}${serving.label}`;

export const SavedMealBuilder = ({ onBack, onSaved }: { onBack: () => void; onSaved: (meal: Recipe) => void }) => {
  const { api } = useApi();
  const [name, setName] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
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
    savingRef.current = true; setSaving(true); setError(""); requestId.current ??= crypto.randomUUID();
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
  if (pickerOpen) return <SectionFoodSearch context="Saved meal" onBack={() => setPickerOpen(false)} onSelect={selection => {
    const serving = selection.servings.find(item => item.id === selection.servingId);
    if (!serving) return;
    setFoods(current => [...current, { food: selection.food, serving, quantity: selection.quantity, calories: selection.calories }]);
    requestId.current = null; setPickerOpen(false);
  }} />;
  return <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto flex w-full max-w-[450px] min-h-full flex-col gap-3 px-4 pt-4 pb-5">
        <header className="flex min-h-11 items-center gap-3"><button type="button" aria-label="Back" onClick={onBack} className="grid size-10 shrink-0 place-items-center rounded-full bg-surface"><ArrowLeft size={18} /></button><h2 className="text-[20px] font-bold tracking-tight">New meal</h2></header>
        <section className="rounded-[20px] bg-action p-4 text-on-bright">
          <label className="block text-[11px] font-medium">Meal name<input aria-label="Meal name" autoFocus maxLength={100} value={name} onChange={event => { setName(event.target.value); requestId.current = null; }} placeholder="e.g. Morning routine" className="mt-1 block w-full bg-transparent text-[20px] font-bold outline-none placeholder:text-black/40" /></label>
          <div className="mt-4 flex justify-between text-xs font-semibold"><span>{foods.length} {foods.length === 1 ? "food" : "foods"}</span><span>{formatCalories(foods.length && partial ? null : knownCalories)}</span></div>
        </section>
        <section className="rounded-[20px] bg-butter p-4 text-on-bright" aria-label="Foods in this meal"><h3 className="text-[15px] font-bold">In this meal</h3>
          {foods.length ? <div className="mt-2 grid gap-2">{foods.map((item, index) => <div key={`${item.food.id}-${index}`} className="flex min-w-0 items-center gap-2 rounded-[15px] bg-white/65 py-1.5 pr-1.5 pl-3 text-xs">
            <button type="button" onClick={() => setDetailIndex(index)} className="min-w-0 flex-1 text-left"><strong className="block break-words text-[13px]">{foodDisplayName(item.food.name, item.food.brand).name}</strong><span className="block text-[11px] text-[#55555d]">{servingCaption(item.serving, item.quantity)}</span></button>
            <span className="shrink-0 font-semibold">{formatCalories(item.calories)}</span>
            <button type="button" aria-label={`Options for ${item.food.name}`} onClick={() => { setError(""); setEditingFood(index); }} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5"><MoreVertical size={17} /></button>
          </div>)}</div> : <p className="mt-2 text-xs">No foods yet. Add some below.</p>}
        </section>
        <section className="grid gap-2" aria-label="Add foods"><h3 className="text-[15px] font-bold">Add foods</h3>
          {foods.length < 30 ? <FoodSearchButton context="Saved meal" onClick={() => setPickerOpen(true)} /> : <p className="text-xs text-muted">This meal has reached the 30 food limit.</p>}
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
    <footer className="shrink-0 bg-canvas px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]"><button type="button" disabled={saving} onClick={() => void save()} className="mx-auto block min-h-[52px] w-full max-w-[418px] rounded-full bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50">{saving ? "Saving…" : "Save meal"}</button></footer>
  </div>;
};
