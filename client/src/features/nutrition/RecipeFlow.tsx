import { createRequestId } from "../../lib/uuid";
import { BackButton } from "../../components/common/BackButton";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, MoreVertical, Search, Trash2 } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Dialog } from "../../components/ui/dialog";
import { foodDisplayName, normalizeFoodSearch } from "./food-name";
import type { Food } from "./FoodSearch";
import { FoodSearchButton, SectionFoodDetail, SectionFoodSearch, type FoodSelection } from "./SectionFoodSearch";

type Serving = { id: string; label: string; grams: number | null; ml: number | null };
type IngredientInput = { original: string; foodId: string; servingId: string; quantity: number };
type Ingredient = IngredientInput & { name: string; source: string; serving: { label: string; quantity: number }; nutrients: Record<string, number | null>; partialNutrients?: string[] };
export type Recipe = { id?: string; kind?: "recipe" | "saved_meal"; name: string; servings: number; instructions: string[]; ingredients: Ingredient[]; perServing: Record<string, number | null> };
export type RecipeTemplate = { name: string; ingredients: string[]; instructions: string[] };
type Review = { original: string; search: string; results: Food[]; foodId: string; servings: Serving[]; servingId: string; quantity: string; error: string };

const parseIngredient = (text: string) => {
  const match = text.match(/^\s*(\d+(?:\.\d{1,6})?)\s*(?:(grams?|g|kg|ml|l|lit(?:er|re)s?|oz|lb|cups?|tbsp|tsp|pieces?)\b\s*)?(?:of\s+)?(.+)$/i);
  if (!match) return { search: text.trim(), quantity: "", unit: "" };
  const unit = (match[2] ?? "").toLowerCase();
  return { search: match[3].trim(), quantity: match[1], unit: unit.startsWith("gram") ? "g" : unit.startsWith("lit") ? "l" : unit };
};
const nice = (amount: number | null | undefined, unit: string) => amount == null ? "N/A" : `${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
const servingLabel = (unit: Serving) => {
  const weight = unit.grams !== null && unit.grams !== 1 ? nice(unit.grams, "g") : "";
  const volume = unit.ml !== null && unit.ml !== 1 ? nice(unit.ml, "ml") : "";
  return [unit.label, weight || volume].filter(Boolean).join(" · ");
};
const parsedUnitId = (unit: string, options: Serving[]) => {
  const ids: Record<string, string[]> = { g: ["g"], kg: ["kg"], ml: ["ml"], l: ["l"], oz: ["oz"], lb: ["lb"], cup: ["cup_metric", "cup_us"], tbsp: ["tbsp_metric", "tbsp_us"], tsp: ["tsp_metric", "tsp_us"], piece: [] };
  const key = unit.replace(/s$/, "");
  return (ids[key] ?? [key]).find(id => options.some(option => option.id === id)) ?? "";
};
const matchWords = (value: string) => normalizeFoodSearch(value).match(/[\p{L}\p{N}]+/gu)?.map(word =>
  word === "soya" ? "soy" : word === "chunks" ? "chunk" : word === "cows" ? "cow" : word) ?? [];
const relatedSearch = (query: string) => /\b(soy|soya)\s+(chunks?|nuggets?)\b/i.test(query) ? "textured vegetable protein" : "";
const confidentMatch = (food: Food, query: string) => {
  const terms = matchWords(query);
  return [food.name.split(/[,;]/)[0], ...(food.aliases ?? [])].some(name => {
    const words = matchWords(name);
    return terms.length > 0 && terms.every(term => words.includes(term));
  });
};

export const RecipeFlow = ({ category, initial, editing = false, template, kind = "recipe", addDraft = false, onBack, onSaved, onAdd }: {
  category: string; initial?: Recipe; editing?: boolean; template?: RecipeTemplate;
  kind?: "recipe" | "saved_meal";
  addDraft?: boolean;
  onBack: () => void; onSaved: (recipe: Recipe) => void; onAdd: (recipe: Recipe) => Promise<void>;
}) => {
  const { api } = useApi();
  const [stage, setStage] = useState<"draft" | "review" | "preview" | "details">(initial && !editing ? "details" : "draft");
  const [name, setName] = useState(editing ? initial?.name ?? "" : template?.name ?? "");
  const [servings, setServings] = useState(editing ? initial?.servings ?? 1 : 1);
  const [lines, setLines] = useState<string[]>(editing ? initial?.ingredients.map(item => item.original) ?? [""] : template?.ingredients ?? ["", ""]);
  const [instructions, setInstructions] = useState<string[]>(editing ? initial?.instructions ?? [""] : template?.instructions ?? ["", ""]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [editingMatch, setEditingMatch] = useState<number | null>(null);
  const [picker, setPicker] = useState(false);
  const [detailFood, setDetailFood] = useState<{ index: number; food: Food; servingId: string; quantity: number } | null>(null);
  const [lineEditing, setLineEditing] = useState(false);
  const [lineMenu, setLineMenu] = useState<{ index: number; text: string } | null>(null);
  const existingLines = useRef(new Map<number, Ingredient>(editing ? (initial?.ingredients ?? []).map((item, index) => [index, item]) : []));
  const selectedLines = useRef(new Map<number, FoodSelection>());
  const [preview, setPreview] = useState<Recipe | null>(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [calories, setCalories] = useState<(number | null)[]>([]);
  const [calculatedKey, setCalculatedKey] = useState("");
  const requestId = useRef<string | null>(null);
  const submitting = useRef(false);

  const reviewKey = JSON.stringify(reviews.map(item => [item.foodId, item.servingId, item.quantity]));
  useEffect(() => {
    if (stage !== "review") return;
    let active = true;
    Promise.all(reviews.map(item => {
      if (!item.foodId || !item.servingId || !Number(item.quantity)) return Promise.resolve(null);
      return api.request<{ data: { nutrients: { calories: number | null } } }>(`/foods/${encodeURIComponent(item.foodId)}/nutrition?servingId=${encodeURIComponent(item.servingId)}&quantity=${encodeURIComponent(item.quantity)}`)
        .then(result => result.data.nutrients.calories).catch(() => null);
    })).then(values => { if (active) { setCalories(values); setCalculatedKey(reviewKey); } });
    return () => { active = false; };
  // reviewKey contains every field used by the calculation.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, stage, reviewKey]);

  const findServings = async (foodId: string) => (await api.request<{ data: { servings: Serving[] } }>(`/foods/${encodeURIComponent(foodId)}/servings`)).data.servings;
  const findCandidates = async (query: string) => {
    const variants = /\bsoya\b/i.test(query) ? [query, query.replace(/\bsoya\b/gi, "soy")] : [query];
    const results = await Promise.all(variants.map(value => api.request<{ data: { foods: Food[] } }>(`/foods?q=${encodeURIComponent(value)}&limit=10`)));
    let foods = results.flatMap(result => result.data.foods);
    const related = relatedSearch(query);
    if (related && !foods.some(food => confidentMatch(food, query))) {
      const alternatives = await api.request<{ data: { foods: Food[] } }>(`/foods?q=${encodeURIComponent(related)}&limit=10`);
      foods = [...alternatives.data.foods, ...foods];
    }
    return [...new Map(foods.map(food => [food.id, food])).values()];
  };
  const matchIngredients = async () => {
    const nonempty = lines.map((line, index) => ({ original: line.trim(), index })).filter(item => item.original);
    if (!name.trim() || !nonempty.length) { setError("Enter a recipe name and at least one ingredient."); return; }
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setError("");
    try {
      const matched = await Promise.all(nonempty.map(async ({ original, index }) => {
        const existing = existingLines.current.get(index);
        if (existing?.foodId && existing.servingId) {
          const [food, options] = await Promise.all([
            api.request<{ data: Food }>(`/foods/${encodeURIComponent(existing.foodId)}`),
            findServings(existing.foodId),
          ]);
          return { original, search: food.data.name, results: [food.data], foodId: existing.foodId, servings: options,
            servingId: existing.servingId, quantity: String(existing.quantity), error: "" };
        }
        const selected = selectedLines.current.get(index);
        if (selected) return { original, search: selected.food.name, results: [selected.food], foodId: selected.food.id,
          servings: selected.servings, servingId: selected.servingId, quantity: String(selected.quantity), error: "" };
        const parsed = parseIngredient(original);
        const candidates = await findCandidates(parsed.search);
        const first = candidates.find(food => confidentMatch(food, parsed.search));
        const options = first ? await findServings(first.id) : [];
        const unit = parsedUnitId(parsed.unit, options);
        return { original, search: parsed.search, results: candidates, foodId: first?.id ?? "", servings: options,
          servingId: unit, quantity: parsed.quantity, error: first ? "" : candidates.length ? "Choose a matching food. Related foods may have different nutrition." : "No match found. Search for this ingredient below." };
      }));
      setReviews(matched);
      const unresolved = matched.findIndex(item => !item.foodId || !item.servingId);
      setEditingMatch(unresolved < 0 ? null : unresolved); setStage("review"); requestId.current = null;
    } catch (err) { setError(err instanceof Error ? err.message : "Could not search ingredients."); }
    finally { submitting.current = false; setBusy(false); }
  };
  const searchIngredient = async (index: number) => {
    const item = reviews[index]; if (!item.search.trim()) return;
    setBusy(true); setError("");
    try {
      const query = item.search.trim();
      const foods = await findCandidates(query);
      setReviews(current => current.map((row, i) => i === index ? { ...row, results: foods, foodId: "", servingId: "", servings: [], error: foods.length ? "Choose a food match." : "No foods found. Try another search." } : row));
    } catch (err) { setError(err instanceof Error ? err.message : "Could not search foods."); }
    finally { setBusy(false); }
  };
  const chooseFood = async (index: number, foodId: string) => {
    setBusy(true); setError("");
    try {
      const options = foodId ? await findServings(foodId) : [];
      setReviews(current => current.map((row, i) => i === index ? { ...row, foodId, servings: options,
        servingId: options.some(item => item.id === row.servingId) ? row.servingId : parsedUnitId(parseIngredient(row.original).unit, options), error: "" } : row));
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load servings."); }
    finally { setBusy(false); }
  };
  const input = () => ({ name: name.trim(), servings, instructions: instructions.map(line => line.trim()).filter(Boolean),
    ingredients: reviews.map(item => ({ original: item.original, foodId: item.foodId, servingId: item.servingId, quantity: Number(item.quantity) })) });
  const makePreview = async () => {
    if (reviews.some(item => !item.foodId || !item.servingId || !/^\d+(?:\.\d{1,6})?$/.test(item.quantity) || Number(item.quantity) <= 0 || Number(item.quantity) > 5000)) {
      setError("Choose a food, unit and positive amount for every ingredient."); return;
    }
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setError("");
    try { const result = await api.request<{ data: Recipe }>("/recipes/preview", { method: "POST", body: JSON.stringify(input()) }); setPreview(result.data); setStage("preview"); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not calculate this recipe."); }
    finally { submitting.current = false; setBusy(false); }
  };
  const save = async () => {
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setError(""); requestId.current ??= createRequestId();
    try {
      const result = editing && initial?.id
        ? await api.request<{ data: Recipe }>(`/recipes/${encodeURIComponent(initial.id)}`, { method: "PUT", body: JSON.stringify(input()) })
        : await api.request<{ data: Recipe }>("/recipes", { method: "POST", body: JSON.stringify({ ...input(), kind, requestId: requestId.current }) });
      onSaved(result.data);
    }
    catch (err) { setError(err instanceof Error ? err.message : "Could not save this recipe."); }
    finally { submitting.current = false; setBusy(false); }
  };
  const add = async () => {
    if (!preview || submitting.current) return;
    submitting.current = true; setBusy(true); setError("");
    try { await onAdd(preview); } catch (err) { setError(err instanceof Error ? err.message : "Could not add this recipe."); }
    finally { submitting.current = false; setBusy(false); }
  };
  const back = () => {
    setError("");
    if (stage === "review") setStage("draft");
    else if (stage === "preview") { requestId.current = null; setStage("review"); }
    else onBack();
  };
  const header = stage === "draft" ? (editing ? (kind === "saved_meal" ? "Edit meal" : "Edit recipe") : kind === "saved_meal" ? "New meal" : "New recipe") : stage === "review" ? (kind === "saved_meal" ? "Review foods" : "Review ingredients") : stage === "details" ? (initial?.kind === "saved_meal" ? "Meal details" : "Recipe details") : preview?.name ?? "Recipe";
  const recipe = preview;
  const currentCalories = calculatedKey === reviewKey ? calories : [];
  const removeLine = (index: number) => {
    existingLines.current = new Map([...existingLines.current].filter(([i]) => i !== index).map(([i, value]) => [i > index ? i - 1 : i, value]));
    selectedLines.current = new Map([...selectedLines.current].filter(([i]) => i !== index).map(([i, value]) => [i > index ? i - 1 : i, value]));
    setLines(items => items.filter((_, i) => i !== index));
    setLineMenu(null);
  };
  const cardInput = "w-full min-w-0 border-b border-line bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted focus:border-action";
  const openFoodDetail = async (index: number) => {
    const selected = selectedLines.current.get(index);
    const existing = existingLines.current.get(index);
    if (!selected && !existing?.foodId) return;
    setError(""); setBusy(true);
    try {
      const food = selected?.food ?? (await api.request<{ data: Food }>(`/foods/${encodeURIComponent(existing!.foodId)}`)).data;
      setDetailFood({ index, food, servingId: selected?.servingId ?? existing!.servingId, quantity: selected?.quantity ?? existing!.quantity });
      setLineMenu(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load food details."); }
    finally { setBusy(false); }
  };
  if (detailFood) return <SectionFoodDetail food={detailFood.food} context={kind === "saved_meal" ? "Saved meal" : "Recipe"}
    initialServing={{ id: detailFood.servingId, quantity: detailFood.quantity }} onBack={() => setDetailFood(null)} onSelect={selection => {
      const index = detailFood.index;
      const original = `${selection.quantity} ${selection.servingId} ${foodDisplayName(selection.food.name, selection.food.brand).name}`.slice(0, 200);
      selectedLines.current.set(index, selection); existingLines.current.delete(index);
      setLines(current => current.map((line, i) => i === index ? original : line)); setDetailFood(null);
    }} />;
  if (picker) return <SectionFoodSearch context={kind === "saved_meal" ? "Saved meal" : "Recipe"} onBack={() => setPicker(false)} onSelect={selection => {
    const original = `${selection.quantity} ${selection.servingId} ${foodDisplayName(selection.food.name, selection.food.brand).name}`.slice(0, 200);
    const empty = lines.findIndex(line => !line.trim());
    const index = empty >= 0 ? empty : lines.length;
    if (index < 30) {
      selectedLines.current.set(index, selection);
      setLines(current => empty >= 0 ? current.map((line, i) => i === empty ? original : line) : [...current, original]);
    }
    setPicker(false);
  }} />;
  return <div className="flex h-full min-h-0 flex-col bg-canvas text-ink">
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto grid w-full max-w-[450px] grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-4 pb-5">
        <header className="flex min-h-11 items-center gap-3"><BackButton onClick={back} /><h2 className="break-words text-[22px] font-bold tracking-tight">{header}</h2></header>
        {stage === "draft" && <>
          <section className="grid gap-3 bg-surface p-4 text-ink"><label className="grid gap-1 text-xs text-muted">{kind === "saved_meal" ? "Meal name" : "Recipe name"}<input aria-label={kind === "saved_meal" ? "Meal name" : "Recipe name"} maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Soya chunks" className="min-h-9 w-full bg-transparent text-lg font-bold text-ink outline-none placeholder:text-muted focus:outline-1 focus:outline-accent" /></label>
            <div className="flex items-center justify-between"><span className="text-sm font-semibold">Servings</span><div className="flex items-center gap-3"><button type="button" aria-label="Decrease servings" onClick={() => setServings(value => Math.max(1, value - 1))} className="grid size-10 place-items-center bg-soft text-ink">−</button><strong>{servings}</strong><button type="button" aria-label="Increase servings" onClick={() => setServings(value => Math.min(100, value + 1))} className="grid size-10 place-items-center bg-soft text-ink">+</button></div></div>
          </section>
          <section className="grid gap-2 bg-surface p-4 text-ink"><div className="flex items-center justify-between"><h3 className="font-bold">{kind === "saved_meal" ? "Foods" : "Ingredients"}</h3><button type="button" aria-label={kind === "saved_meal" ? "Add food" : "Add ingredient"} disabled={lines.length >= 30} onClick={() => setLines(value => [...value, ""])} className="grid size-10 place-items-center bg-action text-xl text-on-bright disabled:opacity-50">+</button></div>
            {(lines.length < 30 || lines.some(line => !line.trim())) && <FoodSearchButton compact context={kind === "saved_meal" ? "Saved meal foods" : "Recipe ingredients"} onClick={() => setPicker(true)} />}
            {lines.map((line, index) => {
              const selected = selectedLines.current.get(index);
              const existing = existingLines.current.get(index);
              const calories = selected?.calories ?? existing?.nutrients?.calories;
              const serving = existing?.serving;
              const amount = selected ? `${selected.quantity} ${selected.servings.find(unit => unit.id === selected.servingId)?.label ?? selected.servingId}`
                : serving ? `${serving.quantity} × ${serving.label}` : "";
              const display = selected ? foodDisplayName(selected.food.name, selected.food.brand).name : existing?.name ? foodDisplayName(existing.name).name : "";
              return <div key={index} className="flex min-w-0 items-center gap-2 border-t border-line py-1.5">
                <div className="min-w-0 flex-1">
                  {display ? <button type="button" onClick={() => void openFoodDetail(index)} className="w-full text-left"><span className="block break-words text-sm font-semibold">{display}</span><span className="block text-[11px] text-muted">{amount}</span></button>
                    : <input aria-label={`Ingredient ${index + 1}`} value={line} maxLength={200} onChange={event => {
                      selectedLines.current.delete(index); existingLines.current.delete(index);
                      setLines(items => items.map((item, i) => i === index ? event.target.value : item));
                    }} placeholder="e.g. 80 g soya chunks" className="min-h-10 w-full bg-transparent text-sm outline-none placeholder:text-black/45" />}
                </div>
                {display && <span className="shrink-0 text-xs font-semibold">{calories == null ? "N/A" : `${Math.round(calories).toLocaleString()} Cal`}</span>}
                {line && <button type="button" aria-label={`Options for ingredient ${index + 1}`} onClick={() => { setLineEditing(false); setLineMenu({ index, text: line }); }} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-black/5"><MoreVertical size={17} /></button>}
              </div>;
            })}
          </section>
          {kind !== "saved_meal" && <section className="grid gap-2 bg-surface p-4 text-ink"><div className="flex items-center justify-between"><h3 className="font-bold">Instructions</h3><button type="button" aria-label="Add instruction" disabled={instructions.length >= 30} onClick={() => setInstructions(value => [...value, ""])} className="grid size-10 place-items-center bg-action text-xl text-on-bright disabled:opacity-50">+</button></div>
            {instructions.map((line, index) => <div key={index} className="flex items-center gap-2"><span className="grid size-6 shrink-0 place-items-center bg-accent-soft text-xs text-accent">{index + 1}</span><input aria-label={`Instruction ${index + 1}`} value={line} maxLength={500} onChange={event => setInstructions(items => items.map((item, i) => i === index ? event.target.value : item))} placeholder="e.g. Soak in hot water" className={cardInput} />{instructions.length > 1 && <button type="button" aria-label={`Remove instruction ${index + 1}`} onClick={() => setInstructions(items => items.filter((_, i) => i !== index))} className="grid size-9 shrink-0 place-items-center text-muted"><Trash2 size={15} /></button>}</div>)}
          </section>}
        </>}
        {stage === "review" && <><p className="text-sm text-muted">Confirm the food matches and adjust the amounts before continuing.</p>
          <div className="flex items-center justify-between rounded-[18px] bg-surface px-4 py-3 text-sm"><span>{servings} {servings === 1 ? "serving" : "servings"}</span><span className="text-xs text-muted">{currentCalories.length === reviews.length && currentCalories.every(value => value !== null) ? `${nice(currentCalories.reduce<number>((sum, value) => sum + (value ?? 0), 0) / servings, "kcal")} per serving` : "Calories unavailable"}</span></div>
          {reviews.map((item, index) => {
            const match = item.results.find(food => food.id === item.foodId);
            const update = (patch: Partial<Review>) => setReviews(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
            return <section key={index} className="grid min-w-0 gap-3 rounded-[18px] bg-list-row p-4 text-on-bright">
              <button type="button" aria-expanded={editingMatch === index} aria-label={`Review ingredient ${index + 1}`} onClick={() => setEditingMatch(editingMatch === index ? null : index)} className="flex min-w-0 items-center justify-between gap-3 text-left">
                <span className="min-w-0"><strong className="block break-words text-[15px]">{match ? foodDisplayName(match.name, match.brand).name : item.original}</strong><span className="block text-xs text-[#55555d]">{item.quantity && item.servingId ? `${item.quantity} ${item.servings.find(unit => unit.id === item.servingId)?.label ?? ""}` : match ? item.original : "Choose a food match"}</span></span>
                <span className="flex shrink-0 items-center gap-1 text-xs font-semibold">{currentCalories[index] == null || !item.servingId ? "Review" : nice(currentCalories[index], "kcal")}<ChevronDown size={14} className={editingMatch === index ? "rotate-180" : ""} /></span>
              </button>
              {editingMatch === index && <>
              
              <div className="flex min-w-0 items-start gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-lavender text-xs font-bold">{index + 1}</span><div className="min-w-0 flex-1"><p className="break-words text-xs text-[#55555d]">{item.original}</p><h3 className="break-words text-[15px] font-bold leading-snug">{match ? foodDisplayName(match.name, match.brand).name : "Choose a food"}</h3>{match && <p className="break-words text-xs text-[#55555d]">{[foodDisplayName(match.name, match.brand).description, match.brand].filter(Boolean).join(" · ")}</p>}</div></div>
              <span className="flex items-center gap-2 text-xs font-semibold"><Search size={14} /> Change food match</span>
              {editingMatch === index && <div className="grid gap-2 rounded-[16px] bg-[#eeedf1] p-3">
                <form className="flex gap-2" onSubmit={event => { event.preventDefault(); void searchIngredient(index); }}><input aria-label={`Search ingredient ${index + 1}`} value={item.search} onChange={event => update({ search: event.target.value })} className="min-h-11 min-w-0 flex-1 rounded-full border border-black/20 bg-white px-3 text-sm" /><button type="submit" disabled={busy || !item.search.trim()} className="rounded-full bg-canvas px-4 text-xs font-semibold text-white disabled:opacity-50">Search</button></form>
                <div className="grid max-h-48 gap-1 overflow-y-auto">{item.results.map(food => <button key={food.id} type="button" disabled={busy} onClick={() => void chooseFood(index, food.id)} className={`flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs ${food.id === item.foodId ? "bg-mint" : "bg-white"}`}><span className="min-w-0 break-words"><strong className="block">{foodDisplayName(food.name, food.brand).name}</strong><span className="text-[#55555d]">{[foodDisplayName(food.name, food.brand).description, food.brand].filter(Boolean).join(" · ")}</span></span>{food.id === item.foodId && <Check size={16} className="shrink-0" />}</button>)}</div>
                {item.error && <p className="text-xs">{item.error}</p>}
              </div>}
              <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2"><label className="grid min-w-0 gap-1 text-xs font-semibold">Amount<input aria-label={`Amount ${index + 1}`} type="number" min="0.000001" max="5000" step="any" value={item.quantity} onChange={event => update({ quantity: event.target.value })} placeholder="Amount" className="min-h-11 min-w-0 rounded-xl border border-black/20 bg-white px-3 text-sm font-normal" /></label>
                <label className="grid min-w-0 gap-1 text-xs font-semibold">Unit<select aria-label={`Unit ${index + 1}`} value={item.servingId} onChange={event => update({ servingId: event.target.value })} className="min-h-11 min-w-0 w-full rounded-xl border border-black/20 bg-white px-2 text-sm font-normal"><option value="">Choose unit</option>{item.servings.map(unit => <option key={unit.id} value={unit.id}>{servingLabel(unit)}</option>)}</select></label></div>
              <div className="flex items-center justify-between gap-2 border-t border-black/10 pt-2 text-xs"><span className="text-[#55555d]">Ingredient energy</span><strong>{!item.foodId || !item.servingId || !Number(item.quantity) ? "Choose amount and unit" : currentCalories[index] == null ? "N/A" : nice(currentCalories[index], "kcal")}</strong></div>
              <button type="button" onClick={() => setEditingMatch(null)} className="min-h-11 rounded-full bg-canvas px-4 text-sm font-semibold text-white">Done</button>
              </>}
            </section>;
          })}
        </>}
        {(stage === "preview" || stage === "details") && recipe && <>
          {stage === "details" && <><h3 className="text-xl font-bold">{recipe.name}</h3><p className="text-xs text-muted">1 serving · {category}</p></>}
          <div className={`bg-surface p-3 text-sm ${stage === "details" ? "" : "rounded-[20px]"}`}>{recipe.servings} {recipe.servings === 1 ? "serving" : "servings"} per recipe</div>
          <div className={`bg-action p-5 text-on-bright ${stage === "details" ? "" : "rounded-[20px]"}`}><p className="text-sm">Calories per serving</p><strong className="text-[42px] leading-none font-bold">{nice(recipe.perServing.calories, "")}</strong></div>
          <div className="grid grid-cols-2 gap-2.5">{([{ key: "protein", label: "Protein", color: "bg-lavender" }, { key: "carbs", label: "Carbs", color: "bg-butter" }, { key: "fat", label: "Fat", color: "bg-blush" }, { key: "fibre", label: "Fibre", color: "bg-mint" }] as const).map(item => <div key={item.key} className={`p-4 ${stage === "details" ? "bg-surface text-ink" : `rounded-[20px] text-on-bright ${item.color}`}`}><p className={`text-xs ${stage === "details" ? "text-muted" : ""}`}>{item.label}</p><strong className="text-xl">{nice(recipe.perServing[item.key], "g")}</strong></div>)}</div>
          <h3 className="font-bold">{kind === "saved_meal" ? "Foods" : "Ingredients"}</h3>{recipe.ingredients.map((item, index) => <div key={index} className={`flex items-center justify-between gap-3 p-3 ${stage === "details" ? "bg-surface text-ink" : "rounded-[18px] bg-list-row text-on-bright"}`}><div className="min-w-0"><strong className="block break-words text-sm">{foodDisplayName(item.name).name}</strong><span className={`text-xs ${stage === "details" ? "text-muted" : ""}`}>{["g", "ml", "kg", "oz", "lb"].includes(item.serving.label) ? `${item.serving.quantity} ${item.serving.label}` : `${item.serving.quantity === 1 ? "" : `${item.serving.quantity} × `}${item.serving.label}`} · {item.source}</span></div><strong className="shrink-0 text-xs">{nice(item.nutrients.calories, "kcal")}{item.partialNutrients?.includes("calories") ? " · partial" : ""}</strong></div>)}
          {kind !== "saved_meal" && recipe.instructions.length > 0 && <><h3 className="font-bold">Instructions</h3><ol className={`list-decimal space-y-2 bg-surface py-4 pr-4 pl-9 text-sm ${stage === "details" ? "" : "rounded-[18px]"}`}>{recipe.instructions.map((line, index) => <li key={index}>{line}</li>)}</ol></>}
          <p className="text-xs text-muted">Nutrition per serving is calculated from the listed ingredients. Missing source values are shown as N/A.</p>
        </>}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      </div>
    </div>
    <Dialog open={lineMenu !== null} onOpenChange={open => { if (!open) setLineMenu(null); }} title={lineEditing ? (kind === "saved_meal" ? "Edit food" : "Edit ingredient") : (kind === "saved_meal" ? "Food options" : "Ingredient options")} popup contentClassName="!mt-4">
      {lineMenu && (lineEditing ? <form className="grid gap-3" onSubmit={event => {
        event.preventDefault();
        if (!lineMenu.text.trim()) return;
        if (lineMenu.text !== lines[lineMenu.index]) {
          selectedLines.current.delete(lineMenu.index); existingLines.current.delete(lineMenu.index);
          setLines(items => items.map((line, index) => index === lineMenu.index ? lineMenu.text.trim() : line));
        }
        setLineMenu(null);
      }}>
        <label className="grid gap-1 text-sm font-semibold">{kind === "saved_meal" ? "Food" : "Ingredient"}<input value={lineMenu.text} maxLength={200} onChange={event => setLineMenu({ ...lineMenu, text: event.target.value })} className="min-h-12 rounded-xl border border-line bg-canvas px-4 text-ink" /></label>
        <button type="submit" disabled={!lineMenu.text.trim()} className="min-h-12 rounded-full bg-action text-sm font-bold text-on-bright disabled:opacity-50">Save changes</button>
        <button type="button" onClick={() => setLineMenu(null)} className="min-h-12 rounded-full bg-canvas text-sm font-semibold">Cancel</button>
      </form> : <div className="grid gap-2">
        <p className="break-words pb-1 text-sm text-muted">{lineMenu.text}</p>
        <button type="button" disabled={busy} onClick={() => {
          if (selectedLines.current.has(lineMenu.index) || existingLines.current.get(lineMenu.index)?.foodId) void openFoodDetail(lineMenu.index);
          else setLineEditing(true);
        }} className="min-h-12 rounded-full bg-canvas text-sm font-semibold text-ink">Edit</button>
        <button type="button" onClick={() => removeLine(lineMenu.index)} className="min-h-12 rounded-full bg-canvas text-sm font-semibold text-ink">Remove</button>
        <button type="button" onClick={() => setLineMenu(null)} className="min-h-12 rounded-full bg-canvas text-sm font-semibold text-ink">Cancel</button>
      </div>)}
    </Dialog>
    <footer className="shrink-0 bg-canvas px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]"><button type="button" disabled={busy} onClick={() => void (stage === "draft" ? matchIngredients() : stage === "review" ? makePreview() : stage === "preview" && !addDraft ? save() : add())} className={`mx-auto block min-h-[54px] w-full max-w-[418px] bg-action px-5 text-sm font-bold text-on-bright disabled:opacity-50 ${stage === "details" || stage === "draft" ? "" : "rounded-full"}`}>{busy ? "Please wait…" : stage === "draft" || stage === "review" ? "Next" : stage === "preview" && !addDraft ? (editing ? "Save changes" : kind === "saved_meal" ? "Save meal" : "Save recipe") : `Add to ${category}`}</button></footer>
  </div>;
};
