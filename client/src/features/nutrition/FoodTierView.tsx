import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useApi } from "../../lib/api-context";
import type { Food } from "./FoodSearch";
import { curatedFoodTiers } from "./food-tier-lists";

type FoodRef = { id: string; label: string };
export type FoodGroup = { name: string; examples: string; color: string; foods: FoodRef[] };
const f = (id: string, label: string): FoodRef => ({ id, label });
const eggs = f("173424", "Eggs"), chicken = f("171477", "Chicken breast"), salmon = f("171998", "Salmon"), tuna = f("173709", "Tuna"),
  greek = f("170894", "Greek yogurt"), cottage = f("173417", "Cottage cheese"), turkey = f("174516", "Turkey"), paneer = f("2705740", "Paneer"),
  tofu = f("172475", "Tofu"), lentils = f("172421", "Lentils"), edamame = f("168411", "Edamame"), sardines = f("175139", "Sardines"),
  chickpeas = f("173800", "Chickpeas"), beans = f("173740", "Kidney beans"), milk = f("171265", "Whole milk"), peanuts = f("173806", "Peanuts"),
  almonds = f("170567", "Almonds"), walnuts = f("170187", "Walnuts"), cashews = f("170162", "Cashews"), oats = f("169705", "Oats"),
  chia = f("170554", "Chia seeds"), yogurt = f("171284", "Yogurt"), guava = f("173044", "Guava"), blueberries = f("171711", "Blueberries"), spinach = f("168462", "Spinach");

export const foodGroups: FoodGroup[] = [
  { name: "Protein", examples: "Chicken breast, eggs", color: "bg-butter", foods: [eggs, chicken, salmon, tuna, greek, cottage, turkey, paneer, tofu, lentils, edamame, sardines, chickpeas, beans, milk, peanuts, almonds, cashews, oats] },
  { name: "Carbohydrates", examples: "Oats, sweet potato", color: "bg-lavender", foods: [oats, f("168483", "Sweet potato"), f("169753", "Rice"), f("171844", "Roti")] },
  { name: "Vegetarian protein", examples: "Paneer, Greek yogurt", color: "bg-blush", foods: [paneer, greek, tofu, lentils, chickpeas] },
  { name: "Plant protein", examples: "Tofu, edamame", color: "bg-mint", foods: [tofu, edamame, lentils, chickpeas] },
  { name: "Fibre-rich", examples: "Rajma, guava", color: "bg-butter", foods: [beans, guava, chia, oats] },
  { name: "Healthy fats", examples: "Almonds, walnuts", color: "bg-lavender", foods: [almonds, walnuts, f("170162", "Cashews")] },
  { name: "Hydration and electrolytes", examples: "Water, coconut water", color: "bg-blush", foods: [f("174158", "Water"), f("174831", "Coconut water")] },
  { name: "Probiotic", examples: "Yogurt, buttermilk", color: "bg-mint", foods: [yogurt, f("170874", "Buttermilk")] },
  { name: "Mineral-rich", examples: "Spinach, almonds", color: "bg-butter", foods: [spinach, almonds, chia] },
  { name: "Antioxidant-rich", examples: "Guava, blueberries", color: "bg-lavender", foods: [guava, blueberries] },
  { name: "Omega-3-rich", examples: "Salmon, sardines", color: "bg-blush", foods: [salmon, sardines, chia, walnuts] },
  { name: "Superfoods", examples: "Kale, chia seeds", color: "bg-mint", foods: [f("168421", "Kale"), chia] },
];

type TierViewProps = { group: FoodGroup; onBack: () => void; onFood: (food: Food) => void };

const illustrativeTiers = [
  { label: "S", text: "Superb", color: "bg-[#ff535f]" },
  { label: "A", text: "Excellent", color: "bg-[#ff9d38]" },
  { label: "B", text: "Good", color: "bg-[#f6cb36]" },
  { label: "C", text: "Decent", color: "bg-[#f9e5a0]" },
  { label: "D", text: "Low return", color: "bg-[#a7dfcb]" },
  { label: "E", text: "Low priority", color: "bg-[#a8c9ef]" },
];

const tierNotes: Record<string, string> = {
  "Superfoods": "Superfood is an informal label. These examples highlight varied nutrients, fibre and protein. Serving size and preparation matter.",
  "Healthy fats": "Compare whole foods and oils by their fat profile. These tiers are illustrative. Unsaturated oils can also be useful choices, and ghee and other saturated fats are best used in moderation.",
  "Vegetarian protein": "Examples include dairy and plant foods. Preparation and portion size affect protein intake.",
  "Plant protein": "Examples include soy foods, legumes, seeds and grains. Compare actual portions and protein values in food details.",
  "Carbohydrates": "Examples are grouped by their typical role in energy and fibre intake. Individual needs and preparation vary.",
  "Omega-3-rich": "Marine EPA and DHA and plant ALA differ. These examples are not nutritionally interchangeable.",
  "Probiotic": "Fermented foods may contain live cultures. Heating and processing can remove them, so check the product label.",
  "Hydration and electrolytes": "Water is a good everyday hydration choice. Food and drink electrolyte content varies.",
  "Antioxidant-rich": "Examples of foods containing antioxidant compounds. The tiers are illustrative and do not measure health effects.",
  "Mineral-rich": "Examples provide different minerals. Check the food detail for actual amounts per serving.",
  "Fibre-rich": "Fibre content varies with preparation and serving size. Check the food detail for actual amounts.",
};

const CuratedFoodTierView = ({ group, onBack, onFood }: TierViewProps) => {
  const { api } = useApi();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const openFood = async (id: string) => {
    if (loadingId) return;
    setLoadingId(id); setError("");
    try {
      const result = await api.request<{ data: Food }>(`/foods/${encodeURIComponent(id)}`);
      onFood(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this food. Please try again.");
    } finally { setLoadingId(null); }
  };
  return <div className="h-full min-h-0 overflow-y-auto bg-canvas text-ink">
    <div className="mx-auto grid w-full max-w-[450px] grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-4 pb-6">
      <header className="flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back to food categories" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface"><ArrowLeft size={19} /></button>
        <h2 className="text-xl font-bold">{group.name === "Superfoods" ? "Superfoods tier list" : group.name === "Healthy fats" ? "Healthy fat sources" : `${group.name} foods`}</h2>
      </header>
      <p className="text-xs text-muted">Illustrative tiers for browsing. {tierNotes[group.name]}</p>
      {curatedFoodTiers[group.name].map((foods, index) => {
        const tier = illustrativeTiers[index];
        if (!foods.length) return null;
        return <section key={tier.label} aria-label={`Tier ${tier.label}`} className="flex min-w-0 overflow-hidden rounded-[18px] bg-surface">
          <div className={`grid w-[66px] shrink-0 place-content-center px-1 text-center text-on-bright ${tier.color}`}>
            <strong className="text-2xl leading-tight">{tier.label}</strong>
            <span className="text-[10px]">{tier.text}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 p-2.5">
            {foods.map(food => <button key={food.id} type="button" disabled={loadingId !== null} onClick={() => void openFood(food.id)}
              className="min-h-9 max-w-full rounded-full bg-list-row px-3 py-1.5 text-left text-xs font-semibold text-on-bright disabled:opacity-70">
              {loadingId === food.id ? "Loading…" : food.label}
            </button>)}
          </div>
        </section>;
      })}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <p className="text-center text-xs text-muted">Tap a food to view its nutrition or add it.</p>
    </div>
  </div>;
};

const CatalogFoodTierView = ({ group, onBack, onFood }: TierViewProps) => {
  const { api } = useApi();
  const [items, setItems] = useState<{ label: string; food: Food }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    Promise.all(group.foods.map(async ref => ({ label: ref.label, food: (await api.request<{ data: Food }>(`/foods/${encodeURIComponent(ref.id)}`)).data })))
      .then(result => { if (active) setItems(result); })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : "Could not load foods."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, group]);
  const tiers = [
    { label: "S", text: "25 g or more", min: 25, color: "bg-action" },
    { label: "A", text: "20–<25 g", min: 20, color: "bg-butter" },
    { label: "B", text: "15–<20 g", min: 15, color: "bg-mint" },
    { label: "C", text: "10–<15 g", min: 10, color: "bg-lavender" },
    { label: "D", text: "5–<10 g", min: 5, color: "bg-blush" },
    { label: "E", text: "below 5 g", min: 0, color: "bg-[#cbc7d1]" },
  ];
  const byTier = (amount: number) => tiers.find(tier => amount >= tier.min)?.label;
  return <div className="h-full overflow-y-auto bg-canvas text-ink"><div className="mx-auto grid w-full max-w-[450px] grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-4 pb-6">
    <header className="flex items-center gap-3"><button type="button" onClick={onBack} aria-label="Back to food categories" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface"><ArrowLeft size={19} /></button><h2 className="text-xl font-bold">{group.name} foods</h2></header>
    {group.name === "Protein" ? <p className="text-xs text-muted">Protein per 100 g of the listed food. Tiers compare protein content only; they are not a health ranking.</p> : <p className="text-xs text-muted">Tap a food to see its source, serving options and nutrients.{group.name === "Probiotic" ? " Live cultures vary by product." : ""}</p>}
    {loading && <p role="status" className="text-xs text-muted">Loading foods…</p>}{error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    {group.name === "Protein" ? tiers.map(tier => { const foods = items.filter(item => item.food.basisUnit === "g" && item.food.nutrients.protein !== null && byTier(item.food.nutrients.protein) === tier.label); if (!foods.length) return null;
      return <section key={tier.label} className="flex overflow-hidden rounded-[20px] bg-surface"><div className={`grid w-20 shrink-0 place-content-center px-2 text-center text-on-bright ${tier.color}`}><strong className="text-2xl">{tier.label}</strong><span className="text-[10px]">{tier.text}</span></div><div className="flex flex-wrap items-center gap-2 p-3">{foods.map(({ food, label }) => <button key={food.id} type="button" onClick={() => onFood(food)} className="rounded-full bg-list-row px-3 py-2 text-xs font-semibold text-on-bright">{label} · {food.nutrients.protein?.toLocaleString(undefined, { maximumFractionDigits: 1 })} g</button>)}</div></section>;
    }) : <div className="grid gap-2">{items.map(({ food, label }) => <button key={food.id} type="button" onClick={() => onFood(food)} className="min-h-12 rounded-full bg-list-row px-4 text-left text-sm font-semibold text-on-bright">{label} <span className="float-right">›</span></button>)}</div>}
    {group.name === "Protein" && items.some(item => item.food.basisUnit !== "g" || item.food.nutrients.protein === null) && <section className="grid gap-2 rounded-[20px] bg-surface p-4"><h3 className="text-sm font-semibold">Protein data unavailable per 100 g</h3><div className="flex flex-wrap gap-2">{items.filter(item => item.food.basisUnit !== "g" || item.food.nutrients.protein === null).map(({ food, label }) => <button key={food.id} type="button" onClick={() => onFood(food)} className="rounded-full bg-list-row px-3 py-2 text-xs font-semibold text-on-bright">{label}</button>)}</div></section>}
    {!loading && !error && <p className="text-center text-xs text-muted">Tap a food to view or add it.</p>}
  </div></div>;
};

export const FoodTierView = (props: TierViewProps) =>
  curatedFoodTiers[props.group.name]
    ? <CuratedFoodTierView {...props} />
    : <CatalogFoodTierView {...props} />;
