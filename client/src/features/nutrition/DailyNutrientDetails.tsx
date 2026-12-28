import { useState } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { nutrientLabels } from "./FoodSearch";
import type { Nutrition } from "./NutritionSection";
import { additionalAdultTargets, adultMicroTargets, type MicroKey } from "./micronutrient-targets";

const groups = [
  { title: "Vitamins", keys: ["vitaminA", "betaCarotene", "vitaminB1", "vitaminB2", "vitaminB5", "vitaminB6", "vitaminB12", "vitaminC", "vitaminD", "vitaminD2", "vitaminE", "biotin", "folate", "niacin", "choline"] },
  { title: "Minerals", keys: ["calcium", "potassium", "magnesium", "iron", "zinc", "copper", "selenium", "manganese", "molybdenum", "iodine", "chromium", "sodium"] },
] as const;
type MealNutrients = Pick<Nutrition, "calories" | "protein" | "carbs" | "fat" | "fibre" | "missingNutrients"> & {
  micronutrients: Record<string, number | null> | null;
};

export const DailyNutrientDetails = ({ intake, meals, locale }: { intake: Nutrition; meals: MealNutrients[]; locale: string }) => {
  const { user } = useApi();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggleGroup = (title: string) => {
    const nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 96;
    setExpanded(current => ({ ...current, [title]: !current[title] }));
    if (nearBottom && expanded[title]) window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      window.scrollTo({ top: Math.max(0, document.documentElement.scrollHeight - window.innerHeight), behavior: "smooth" });
    }));
  };
  const references = adultMicroTargets(user?.age, user?.nutritionSex);
  const additional = additionalAdultTargets(user?.age, user?.nutritionSex);
  const unlisted = (["calories", "protein", "carbs", "fat", "fibre"] as const).some(
    key => intake[key] > meals.reduce((sum, meal) => sum + meal[key], 0) + 0.01,
  );
  const format = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 3 });
  const nutrient = (key: string) => {
      const field = nutrientLabels.find(item => item.key === key)!;
      const target = references[key as MicroKey] ?? additional[key];
      const values = meals.map(meal => meal.micronutrients?.[key]).filter((value): value is number => typeof value === "number");
      const value = values.length ? values.reduce((sum, amount) => sum + amount, 0) : null;
      const partial = value !== null && (values.length < meals.length || unlisted);
      return { field, target, value, partial };
  };
  return <section className="mt-3 grid gap-2" aria-label="Daily micronutrients">
    <h2 className="text-[20px] font-bold tracking-[-.03em]">Micronutrients</h2>
    {groups.map(group => {
      const open = Boolean(expanded[group.title]);
      const tracked = group.keys.map(nutrient).filter(item => item.target && item.target.label !== "Limit");
      const met = tracked.filter(item => item.value !== null && !item.partial && item.value >= item.target!.value).length;
      return <div key={group.title} className="overflow-hidden rounded-[20px] bg-surface px-4">
        <button type="button" aria-expanded={open} onClick={() => toggleGroup(group.title)} className="flex min-h-[56px] w-full items-center justify-between gap-3 text-left">
          <span><strong className="block text-[15px]">{group.title}</strong><span className="text-[11px] text-muted">{tracked.length ? `${met} of ${tracked.length} targets met` : "No reference targets"}</span></span>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-action text-on-bright">{open ? <Minus size={17} /> : <Plus size={17} />}</span>
        </button>
        {open && <dl className="pb-1">{group.keys.map(key => {
          const { field, target, value, partial } = nutrient(key);
          return <div key={key} className="flex min-h-10 items-center justify-between gap-3 border-t border-line py-2 text-[12px]">
            <dt className="min-w-0">{key === "vitaminD" ? "Vitamin D (total)" : field.label}</dt>
            <dd className="shrink-0 text-right font-semibold" title={target ? `${target.label} ${format(target.value)} ${field.unit}${partial ? "; partial food data" : ""}` : "No reference target"}>
              {value === null ? "N/A" : `${format(value)} ${field.unit}`}{partial && <span aria-label="partial data">*</span>}<span className="font-normal text-muted"> {target ? `/ ${format(target.value)} ${field.unit}` : value === null ? "" : "/ no target"}</span>
            </dd>
          </div>;
        })}</dl>}
      </div>;
    })}
    <p className="text-xs text-muted">* Partial food data. N/A means no data is available. <Link to="/profile" className="underline">Profile</Link></p>
    <p className="mt-1 text-xs text-muted"><a href="https://www.fssai.gov.in/upload/advisories/2021/08/6109077a384adDirection_RDA_02_08_2021.pdf" target="_blank" rel="noreferrer" className="underline">ICMR/FSSAI</a> · <a href="https://www.nationalacademies.org/read/13050/chapter/24" target="_blank" rel="noreferrer" className="underline">US reference tables</a></p>
  </section>;
};
