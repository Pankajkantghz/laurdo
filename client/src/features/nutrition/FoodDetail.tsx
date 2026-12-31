import { createRequestId } from "../../lib/uuid";
import { BackButton } from "../../components/common/BackButton";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { Dialog } from "../../components/ui/dialog";
import { nutrientLabels, type Food } from "./FoodSearch";
import { foodDisplayName } from "./food-name";
import { stepFoodQuantity } from "./food-quantity";

type Category = string;
type Region = "IN" | "EU" | "BR" | "US";
type Preference = { region: Region; weightUnit: string; volumeUnit: string };
type Serving = { id: string; label: string; grams: number | null; ml: number | null; source: "USDA" | "standard" | "label" };
type FoodDetails = Food & { basisUnit: "g" | "ml" | "unknown"; nutrientsPer100: Food["nutrients"]; servingOptions: Serving[]; imageUrl: string | null };
const supportedServings = (details: FoodDetails) => details.servingOptions.filter(item =>
  details.basisUnit === "g" ? item.grams != null && item.grams > 0 :
    details.basisUnit === "ml" ? item.ml != null && item.ml > 0 : false);

const initialRegion = (): Region => {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region;
    if (region === "US") return "US";
    if (region === "BR") return "BR";
    if (region && ["AT", "BE", "CH", "DE", "DK", "ES", "FI", "FR", "GB", "IE", "IT", "NL", "NO", "PL", "PT", "SE"].includes(region)) return "EU";
  } catch { /* Fall back to India if the device locale cannot identify a region. */ }
  return "IN";
};
const defaults = (region: Region): Preference => ({
  region, weightUnit: region === "US" ? "oz" : "g", volumeUnit: region === "US" ? "fl_oz_us" : "ml",
});
const groups = [
  { title: "Carbs and sugars", keys: ["carbs", "fibre", "sugar", "addedSugar", "glucose", "fructose", "sucrose", "starch"] },
  { title: "Fats and cholesterol", keys: ["fat", "saturatedFat", "transFat", "cholesterol"] },
  { title: "Vitamins", keys: ["vitaminA", "betaCarotene", "vitaminB1", "vitaminB2", "vitaminB5", "vitaminB6", "vitaminB12", "vitaminC", "vitaminD2", "vitaminE", "biotin", "folate", "niacin", "choline"] },
  { title: "Minerals and water", keys: ["sodium", "calcium", "potassium", "magnesium", "iron", "zinc", "copper", "molybdenum", "selenium", "iodine", "chromium", "manganese", "water"] },
] as const;
const unitName = (serving: Serving, region: Region) => {
  const names: Record<string, string> = {
    g: "Gram (g)", kg: "Kilogram (kg)", oz: "Ounce (oz)", lb: "Pound (lb)",
    ml: "Millilitre (ml)", l: "Litre (L)", fl_oz_us: "US fluid ounce (fl oz)",
    cup_us: "US cup (236.59 ml)", cup_metric: "Metric cup (250 ml)",
    tbsp_us: "US tablespoon", tbsp_metric: "Metric tablespoon (15 ml)",
    tsp_us: "US teaspoon", tsp_metric: "Metric teaspoon (5 ml)",
  };
  if (region === "BR") {
    Object.assign(names, { cup_metric: "xícara (250 ml)", tbsp_metric: "colher de sopa (15 ml)", tsp_metric: "colher de chá (5 ml)" });
  }
  return names[serving.id] ?? serving.label;
};

const shortServingName = (serving: Serving, region: Region) => {
  const label = unitName(serving, region);
  const size = label.match(/^(\d+(?:\.\d+)?\s+)?(extra small|extra large|small|medium|large)\s*\(/i);
  return size ? `${size[1] ?? ""}${size[2]}` : label;
};

type Choice = { id: string; label: string; description?: string };

const SelectionPopup = ({ title, open, onOpenChange, choices, value, onChoose }: {
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  choices: Choice[];
  value: string;
  onChoose: (id: string) => void;
}) => {
  const listRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open || !listRef.current || !selectedRef.current) return;
    const list = listRef.current;
    const selected = selectedRef.current;
    list.scrollTop += selected.getBoundingClientRect().top - list.getBoundingClientRect().top - (list.clientHeight - selected.clientHeight) / 2;
  }, [open, value]);
  return <Dialog open={open} onOpenChange={onOpenChange} title={title} popup squarePopup
  className="food-selection-popup !bg-surface" contentClassName="food-selection-content !mt-3">
  <div ref={listRef} className="food-selection-list grid gap-2 overflow-y-auto overscroll-contain" role="group" aria-label={title}>
    {choices.map(choice => <button key={choice.id} ref={choice.id === value ? selectedRef : undefined} type="button" aria-pressed={choice.id === value} title={[choice.label, choice.description].filter(Boolean).join(" · ")}
      onClick={() => { onChoose(choice.id); onOpenChange(false); }}
      className={`flex min-h-12 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${choice.id === value ? "bg-action text-on-bright" : "bg-soft text-ink hover:bg-canvas"}`}>
      <span className="min-w-0"><span className="block break-words font-semibold">{choice.label}</span>
      {choice.description && <span className={`block text-[11px] leading-tight ${choice.id === value ? "text-on-bright/75" : "text-muted"}`}>{choice.description}</span>}</span>
      {choice.id === value && <Check size={16} className="shrink-0" aria-hidden="true" />}
    </button>)}
  </div>
  <button type="button" onClick={() => onOpenChange(false)} className="mt-3 min-h-12 w-full px-5 text-sm font-semibold text-accent hover:bg-soft">Cancel</button>
</Dialog>;
};

type Props = {
  food: Food; category: Category; categories: string[]; saving: boolean; error: string | null; referenceStyle?: boolean;
  initialServing?: { id: string; quantity: number } | null;
  actionLabel?: string;
  onBack: () => void;
  onAdd: (food: Food, category: Category, servingId: string, quantity: number, requestId: string) => Promise<void>;
};

export const FoodDetail = ({ food: originalFood, category, categories, saving, error, referenceStyle = false, initialServing, actionLabel, onBack, onAdd }: Props) => {
  const { api } = useApi();
  const [alternative, setAlternative] = useState<{ originalId: string; food: Food; serving: { id: string; quantity: number } } | null>(null);
  const activeAlternative = alternative?.originalId === originalFood.id ? alternative : null;
  const food = activeAlternative?.food ?? originalFood;
  const [suggestedFoods, setSuggestedFoods] = useState<Food[]>([]);
  const [details, setDetails] = useState<FoodDetails | null>(null);
  const [preference, setPreference] = useState<Preference>(() => defaults(initialRegion()));
  const [preferenceDraft, setPreferenceDraft] = useState<Preference>(() => defaults(initialRegion()));
  const [selectedMeal, setSelectedMeal] = useState<Category>(category);
  const [mealPickerOpen, setMealPickerOpen] = useState(false);
  const [servingPickerOpen, setServingPickerOpen] = useState(false);
  const [quantityPickerOpen, setQuantityPickerOpen] = useState(false);
  const [customQuantity, setCustomQuantity] = useState("1");
  const [servingId, setServingId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [preferencesMessage, setPreferencesMessage] = useState("");
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const requestId = useRef<string | null>(null);
  const submitting = useRef(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const alternativesRef = useRef<HTMLElement>(null);

  useEffect(() => {
    pageRef.current?.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true); setMessage(""); setDetails(null);
    Promise.all([
      api.request<{ data: FoodDetails }>(`/foods/${encodeURIComponent(food.id)}`),
      api.request<{ data: Preference | null }>("/users/preferences/measurement").catch(() => ({ data: null })),
    ]).then(([result, saved]) => {
      if (!active) return;
      const pref = saved.data ?? defaults(initialRegion());
      setPreference(pref);
      setDetails(result.data);
      const preferred = result.data.basisUnit === "ml" ? pref.volumeUnit : pref.weightUnit;
      const recentServing = activeAlternative?.serving ?? initialServing ?? food.recentLog?.serving;
      const servings = supportedServings(result.data);
      const choice = servings.find(item => item.id === recentServing?.id)
        ?? servings.find(item => item.source === "label")
        ?? servings.find(item => item.id === preferred) ?? servings[0];
      setServingId(choice?.id ?? "");
      setQuantity(choice && choice.id === recentServing?.id && recentServing.quantity > 0
        ? String(recentServing.quantity) : ["g", "ml", "custom_g", "custom_ml"].includes(choice?.id ?? "") ? "100" : "1");
    }).catch(err => { if (active) setMessage(err instanceof Error ? err.message : "Could not load food details."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, food.id, initialServing?.id, initialServing?.quantity, activeAlternative, loadAttempt]);

  useEffect(() => {
    let active = true;
    setSuggestedFoods([]);
    if (!details || details.id !== food.id || details.brand || details.basisUnit === "unknown") return;
    const missing = (["calories", "fibre"] as const).filter(key => details.nutrientsPer100[key] == null);
    const searchName = details.name.split(",")[0].trim();
    if (!missing.length || searchName.length < 3) return;
    api.request<{ data: { foods: Food[] } }>(`/foods?q=${encodeURIComponent(searchName)}&limit=100`)
      .then(result => {
        if (!active) return;
        setSuggestedFoods(result.data.foods.filter(candidate =>
          candidate.id !== food.id && !candidate.brand && candidate.basisUnit === details.basisUnit &&
          candidate.name.split(",")[0].replace(/\s*\([^)]*\)\s*$/, "").trim().toLocaleLowerCase() === searchName.toLocaleLowerCase() &&
          candidate.nutrients.calories != null && candidate.nutrients.fibre != null
        ).slice(0, 3));
      }).catch(() => { /* Alternatives are optional. */ });
    return () => { active = false; };
  }, [api, details, food.id]);

  const useAlternative = (next: Food) => {
    setAlternative({ originalId: originalFood.id, food: next, serving: { id: servingId, quantity: Number(quantity) } });
    setDetails(null); requestId.current = null;
  };

  const savePreferences = async () => {
    setSavingPreferences(true); setPreferencesMessage("");
    try {
      await api.request("/users/preferences/measurement", { method: "PUT", body: JSON.stringify(preferenceDraft) });
      setPreference(preferenceDraft);
      setPreferencesMessage("Measurement preferences saved.");
      setPreferencesOpen(false);
    } catch (err) { setPreferencesMessage(err instanceof Error ? err.message : "Could not save preferences."); }
    finally { setSavingPreferences(false); }
  };
  const option = details?.servingOptions.find(item => item.id === servingId);
  const displayName = foodDisplayName(details?.name ?? food.name, details?.brand ?? food.brand);
  const count = Number(quantity);
  const perServing = details?.basisUnit === "g" ? option?.grams : details?.basisUnit === "ml" ? option?.ml : null;
  const amount = perServing != null ? count * perServing : null;
  const valid = /^\d+(?:\.\d{1,6})?$/.test(quantity) && count > 0 && count <= 5000 && amount !== null && amount >= 0.000001 && amount <= 5000;
  const nutrient = (key: keyof Food["nutrients"]) => {
    const value = details?.nutrientsPer100[key];
    return value == null || !valid || amount === null ? null : value * amount / 100;
  };
  const format = (value: number | null, unit: string) => {
    if (value === null) return "N/A";
    if (value > 0 && value < 0.01) return `<0.01 ${unit}`;
    return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${unit}`;
  };
  const regionalUnits: Record<Region, string[]> = {
    IN: ["g", "kg", "ml", "l", "cup_metric", "tbsp_metric", "tsp_metric"],
    EU: ["g", "kg", "ml", "l", "tbsp_metric", "tsp_metric"],
    BR: ["g", "kg", "ml", "l", "cup_metric", "tbsp_metric", "tsp_metric"],
    US: ["oz", "lb", "fl_oz_us", "cup_us", "tbsp_us", "tsp_us", "g", "ml"],
  };
  const orderedServings = (details ? supportedServings(details) : []).sort((a, b) => {
    if (a.source !== b.source) return a.source === "USDA" ? -1 : 1;
    if (a.source === "USDA") return 0;
    const order = regionalUnits[preference.region];
    const left = order.indexOf(a.id);
    const right = order.indexOf(b.id);
    return (left < 0 ? 100 : left) - (right < 0 ? 100 : right);
  });
  const changeServing = (value: string) => { requestId.current = null; setSaveError(""); setServingId(value); setQuantity(["g", "ml", "custom_g", "custom_ml"].includes(value) ? "100" : "1"); };
  const changeQuantity = (value: string) => { requestId.current = null; setSaveError(""); setQuantity(value); };
  const smallerQuantity = stepFoodQuantity(count, servingId, -1, perServing ?? null);
  const largerQuantity = stepFoodQuantity(count, servingId, 1, perServing ?? null);
  const maxQuantity = perServing && perServing > 0 ? Math.min(5000, Math.floor(5000 / perServing * 1e6) / 1e6) : 0;
  const customValid = /^\d+(?:\.\d{1,6})?$/.test(customQuantity) && Number(customQuantity) > 0 && Number(customQuantity) <= maxQuantity;

  const add = async () => {
    if (!valid || !option || saving || submitting.current) return;
    submitting.current = true;
    setSaveError("");
    try {
      requestId.current ??= createRequestId();
      await onAdd(food, selectedMeal, option.id, count, requestId.current);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save this food. Please try again.");
    }
    finally { submitting.current = false; }
  };

  const groupDescription = (title: string) => {
    if (title === "Carbs and sugars") return `${format(nutrient("carbs"), "g")} carbs, ${format(nutrient("sugar"), "g")} sugar`;
    if (title === "Fats and cholesterol") return `${format(nutrient("fat"), "g")} fat, ${format(nutrient("cholesterol"), "mg")} cholesterol`;
    if (title === "Minerals and water") return `${format(nutrient("potassium"), "mg")} potassium, ${format(nutrient("water"), "g")} water`;
    const count = groups.find(group => group.title === title)?.keys.filter(key => nutrient(key) !== null).length ?? 0;
    return count ? `${count} nutrients available` : "No nutrient data available";
  };

  const servingChoices: Choice[] = orderedServings.map(item => {
    const fullName = unitName(item, preference.region);
    const shortName = shortServingName(item, preference.region);
    const reference = item.source === "USDA" ? (item.grams != null ? `${item.grams} g` : `${item.ml} ml`) : "";
    const description = [reference, shortName !== fullName ? fullName : ""].filter(Boolean).join(" · ");
    return { id: item.id, label: shortName, description: description || undefined };
  });

  const preferences = <div className={`food-detail-preferences ${referenceStyle ? "" : "bg-surface px-4 py-2"}`}>
    <button type="button" aria-haspopup="dialog" aria-expanded={preferencesOpen} onClick={() => { setPreferenceDraft(preference); setPreferencesMessage(""); setPreferencesOpen(true); }} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-[13px] font-semibold">Measurement preferences <span className="text-xs font-normal text-muted">{preference.region} ›</span></button>
    {preferencesMessage && <p role="status" className="pb-2 text-xs text-muted">{preferencesMessage}</p>}
  </div>;
  const preferencesDialog = <Dialog open={preferencesOpen} onOpenChange={next => { if (!savingPreferences) setPreferencesOpen(next); }} title="Measurement preferences" popup squarePopup className="food-preferences-popup !bg-surface" contentClassName="!mt-3">
        <div className="grid gap-3">
          <label className="grid gap-1 text-xs">Region<select className="min-h-11 bg-canvas px-3 text-ink" value={preferenceDraft.region} onChange={event => setPreferenceDraft(defaults(event.target.value as Region))}><option value="IN">India</option><option value="EU">Europe</option><option value="BR">Brazil</option><option value="US">USA</option></select></label>
          <label className="grid gap-1 text-xs">Preferred weight unit<select className="min-h-11 bg-canvas px-3 text-ink" value={preferenceDraft.weightUnit} onChange={event => setPreferenceDraft(current => ({ ...current, weightUnit: event.target.value }))}>{["g", "kg", "oz", "lb"].map(item => <option key={item} value={item}>{unitName({ id: item, label: item, grams: null, ml: null, source: "standard" }, preferenceDraft.region)}</option>)}</select></label>
          <label className="grid gap-1 text-xs">Preferred volume unit<select className="min-h-11 bg-canvas px-3 text-ink" value={preferenceDraft.volumeUnit} onChange={event => setPreferenceDraft(current => ({ ...current, volumeUnit: event.target.value }))}>{["ml", "l", "fl_oz_us", "cup_us", "cup_metric", "tbsp_us", "tbsp_metric", "tsp_us", "tsp_metric"].map(item => <option key={item} value={item}>{unitName({ id: item, label: item, grams: null, ml: null, source: "standard" }, preferenceDraft.region)}</option>)}</select></label>
          <button type="button" disabled={savingPreferences} onClick={() => void savePreferences()} className="min-h-11 bg-action px-4 text-sm font-semibold text-on-bright">{savingPreferences ? "Saving…" : "Save preferences"}</button>
          {preferencesMessage && <p role="status" className="text-xs text-muted">{preferencesMessage}</p>}
          <button type="button" disabled={savingPreferences} onClick={() => setPreferencesOpen(false)} className="min-h-11 text-sm font-semibold text-muted">Cancel</button>
        </div>
      </Dialog>;

  return <div className={`food-detail ${referenceStyle ? "food-detail-reference" : ""} flex h-full min-h-0 w-full min-w-0 flex-col bg-canvas text-ink`}>
    <div ref={pageRef} className="food-detail-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto grid w-full min-w-0 max-w-[450px] grid-cols-[minmax(0,1fr)] gap-2.5 px-4 pt-4 pb-4">
    <header className="flex min-h-11 items-center gap-2.5">
      <BackButton onClick={onBack} label="Back to foods" />
      <div className="min-w-0 flex-1">
        <h2 className="break-words text-[22px] leading-tight font-bold tracking-[-.035em]">{displayName.name}</h2>
        {displayName.description && <p className="mt-1 break-words text-xs text-muted">{displayName.description}</p>}
      </div>
      {details?.imageUrl && <img src={details.imageUrl} alt="" className="size-11 shrink-0 rounded-xl object-cover" />}
    </header>
    {loading && <p role="status" className="py-4 text-sm text-muted">Loading food details…</p>}
    {message && <div className="grid gap-2 py-4"><p role="alert" className="text-sm text-red-400">{message}</p>
      <button type="button" className="min-h-11 bg-surface px-3 text-sm font-semibold text-accent" onClick={() => setLoadAttempt(n => n + 1)}>Retry loading</button></div>}
    {details && <>
      <div className="rounded-[20px] bg-surface px-4">
        <div className="flex min-h-[46px] items-center justify-between gap-3 border-b border-line text-[13px]">
          <span className="shrink-0">Meal</span>
          <button type="button" aria-label={`Meal: ${selectedMeal}`} aria-haspopup="dialog" aria-expanded={mealPickerOpen}
            onClick={() => setMealPickerOpen(true)} className="min-h-11 min-w-0 max-w-[68%] truncate text-right text-[13px] font-bold text-ink">
            {selectedMeal}
          </button>
        </div>
        <button type="button" aria-label={`Serving size: ${option ? shortServingName(option, preference.region) : "unavailable"}`}
          aria-haspopup="dialog" aria-expanded={servingPickerOpen} disabled={!orderedServings.length}
          title={option ? unitName(option, preference.region) : "No supported serving available"}
          onClick={() => setServingPickerOpen(true)}
          className="flex min-h-[46px] w-full items-center justify-between gap-3 border-b border-line text-left text-[13px] disabled:opacity-60">
          <span className="shrink-0">Serving size</span>
          <span className="min-w-0 max-w-[68%] truncate text-right font-bold text-ink">{option ? shortServingName(option, preference.region) : "Unavailable"} <span aria-hidden="true">›</span></span>
        </button>
        {referenceStyle && preferences}
        <div className="flex min-h-[54px] items-center justify-between gap-3 text-[13px]">
          <span>Quantity</span>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Decrease quantity" disabled={!option || smallerQuantity >= count} className="grid size-11 place-items-center rounded-full border border-line text-lg hover:bg-soft disabled:opacity-40" onClick={() => changeQuantity(String(smallerQuantity))}>−</button>
            <button type="button" aria-label={`Quantity: ${quantity}`} aria-haspopup="dialog" onClick={() => { setCustomQuantity(quantity); setQuantityPickerOpen(true); }} className="min-h-11 min-w-12 px-1 text-center text-[13px] font-bold text-ink">{quantity} <span aria-hidden="true" className="text-muted">▾</span></button>
            <button type="button" aria-label="Increase quantity" disabled={!option || largerQuantity <= count} className="grid size-11 place-items-center rounded-full border border-line text-lg hover:bg-soft disabled:opacity-40" onClick={() => changeQuantity(String(largerQuantity))}>+</button>
          </div>
        </div>
      </div>
      {details.basisUnit === "unknown" && <p className="text-sm text-muted">The source does not identify whether values are per 100 g or 100 ml, so this food cannot be calculated.</p>}
      {!valid && servingId && <p role="alert" className="text-sm text-red-400">Choose a positive quantity up to 5,000 g or ml.</p>}
      <div className="min-w-0 rounded-[20px] bg-action px-5 py-4 text-on-bright">
        <p className="text-[13px]">Calories</p>
        <div className="mt-0.5 flex flex-wrap items-end justify-between gap-2">
          <strong className="text-[clamp(36px,12vw,50px)] leading-none font-bold tracking-[-.055em]">{nutrient("calories") === null ? "N/A" : nutrient("calories")! > 0 && nutrient("calories")! < 1 ? "<1" : Math.round(nutrient("calories")!).toLocaleString()}<span className="sr-only"> kcal</span></strong>
          <span className="pb-0.5 text-right text-[12px]">{valid && option?.grams != null ? `Net weight ${format(option.grams * count, "g")}` : valid && option?.ml != null ? `Net volume ${format(option.ml * count, "ml")}` : ""}</span>
        </div>
        {nutrient("calories") === null && suggestedFoods.length > 0 && <button type="button"
          onClick={() => alternativesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="mt-2 min-h-9 text-left text-xs font-semibold underline">Choose a record with calories</button>}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {([{ key: "protein", label: "Protein", color: "bg-lavender" }, { key: "carbs", label: "Carbs", color: "bg-butter" }, { key: "fat", label: "Fat", color: "bg-blush" }, { key: "fibre", label: "Fibre", color: "bg-mint" }] as const).map(item => <div key={item.key} className={`min-w-0 rounded-[20px] px-4 py-3 ${referenceStyle ? "bg-surface text-ink" : "text-on-bright " + item.color}`}><p className="text-[13px]">{item.label}</p><strong className="mt-0.5 block text-[24px] leading-tight font-bold tracking-[-.035em]">{format(nutrient(item.key), "g")}</strong></div>)}
      </div>
      {suggestedFoods.length > 0 && <section ref={alternativesRef} className="grid gap-2 rounded-[20px] bg-surface p-4">
        <h3 className="text-sm font-bold">Other food records</h3>
        <p className="text-xs text-muted">This record is missing calorie or fibre data. These similar records have both values. Check the preparation before switching.</p>
        {suggestedFoods.map(candidate => <button key={candidate.id} type="button" onClick={() => useAlternative(candidate)}
          className="grid gap-0.5 rounded-xl bg-canvas px-3 py-2.5 text-left text-xs hover:bg-soft">
          <strong className="text-sm">{candidate.name}</strong>
          <span className="text-muted">{candidate.source} · {candidate.nutrients.calories?.toLocaleString()} kcal · {candidate.nutrients.fibre?.toLocaleString()} g fibre per 100 {candidate.basisUnit}</span>
        </button>)}
      </section>}
      {food.id !== originalFood.id && <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-4 py-2 text-xs">
        <span className="text-muted">Using an alternative record</span>
        <button type="button" className="min-h-10 font-semibold text-action" onClick={() => useAlternative(originalFood)}>Return to original</button>
      </div>}
      {groups.map((group, index) => <details key={group.title} open={index === 0 || undefined} className="group rounded-[20px] bg-surface px-4">
        <summary className="flex min-h-[68px] cursor-pointer list-none items-center justify-between gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0"><span className="block text-[16px] leading-tight font-bold tracking-[-.025em]">{group.title}</span><span className="mt-1 block text-[11px] leading-snug text-muted">{groupDescription(group.title)}</span></span>
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-[22px] leading-none font-semibold text-on-bright group-open:hidden">+</span><span aria-hidden="true" className="hidden size-8 shrink-0 place-items-center rounded-full bg-action text-[22px] leading-none font-semibold text-on-bright group-open:grid">−</span>
        </summary>
        <dl className="pb-1">{group.keys.map(key => { const item = nutrientLabels.find(field => field.key === key); if (!item) return null; return <div key={key} className="flex min-h-[34px] items-center justify-between gap-3 border-t border-line py-1.5 text-[13px]"><dt>{key === "carbs" ? "Total carbs" : key === "sugar" ? "Total sugars" : item.label}</dt><dd className="shrink-0 text-right font-bold">{format(nutrient(item.key), item.unit)}</dd></div>; })}</dl>
      </details>)}
      {!referenceStyle && preferences}

      {details.basisUnit !== "unknown" && !details.servingOptions.some(item => item.ml !== null) && <p className="px-1 text-xs text-muted">Volume units are unavailable because this food has no source weight-to-volume conversion.</p>}
      <a className="px-1 text-xs text-accent underline" href={details.sourceUrl ?? `https://fdc.nal.usda.gov/food-details/${details.id}/nutrients`} target="_blank" rel="noreferrer">{details.sourceUrl ? details.source : `USDA FoodData Central · ${details.brand ? `${details.brand} · ` : ""}${details.source}`}</a>
      {details.barcode && <p className="px-1 text-xs text-muted">Barcode {details.barcode}</p>}
    </>}
      </div>
    </div>
    {details && <>
      {preferencesDialog}
      <SelectionPopup title="Choose meal" open={mealPickerOpen} onOpenChange={setMealPickerOpen}
        choices={categories.map(name => ({ id: name, label: name }))}
        value={selectedMeal} onChoose={id => { requestId.current = null; setSelectedMeal(id as Category); }} />
      <SelectionPopup title="Serving size" open={servingPickerOpen} onOpenChange={setServingPickerOpen}
        choices={servingChoices} value={servingId} onChoose={changeServing} />
      <Dialog open={quantityPickerOpen} onOpenChange={setQuantityPickerOpen} title="Quantity" popup contentClassName="!mt-3">
        <form className="grid gap-2" onSubmit={event => {
          event.preventDefault();
          if (customValid) { changeQuantity(customQuantity); setQuantityPickerOpen(false); }
        }}>
          <label htmlFor="custom-food-quantity" className="text-xs text-muted">Custom quantity</label>
          <input id="custom-food-quantity" type="number" min="0.000001" max={maxQuantity} step="any" required value={customQuantity} onChange={event => setCustomQuantity(event.target.value)} className="min-h-12 w-full min-w-0 border border-line bg-canvas px-4 text-sm text-ink" />
          {!customValid && <p role="alert" className="text-xs text-muted">Enter a positive quantity up to {maxQuantity}.</p>}
          <button type="submit" disabled={!customValid} className="min-h-12 w-full bg-action px-5 text-sm font-semibold text-on-bright disabled:opacity-50">Apply</button>
        </form>
        <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Quantity choices">
          {(servingId === "g" || servingId === "ml" || servingId === "custom_g" || servingId === "custom_ml" ? ["50", "100", "200"] : ["0.5", "1", "1.5", "2", "3"]).map(value => <button type="button" key={value} disabled={Number(value) > maxQuantity} aria-pressed={quantity === value} onClick={() => { changeQuantity(value); setQuantityPickerOpen(false); }} className={`min-h-11 text-sm font-semibold disabled:opacity-40 ${quantity === value ? "bg-action text-on-bright" : "bg-canvas text-ink"}`}>{value}</button>)}
        </div>
        <button type="button" onClick={() => setQuantityPickerOpen(false)} className="mt-2 min-h-12 w-full rounded-full bg-canvas px-5 text-sm font-semibold text-ink hover:bg-soft">Cancel</button>
      </Dialog>
      <footer className="food-detail-footer z-10 shrink-0 bg-canvas px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-[418px]">
          {(saveError || error) && <p role="alert" className="mb-2 text-sm text-red-400">{saveError || error}</p>}
          <button type="button" disabled={!valid || saving} onClick={() => void add()} className="min-h-[54px] w-full rounded-full bg-action px-5 text-[15px] font-bold text-on-bright disabled:opacity-50">{saving ? (actionLabel ? "Saving…" : "Adding…") : actionLabel ?? `Add to ${selectedMeal}`}</button>
        </div>
      </footer>
    </>}
  </div>;
};
