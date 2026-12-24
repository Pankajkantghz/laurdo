import { useLanguage } from "../../lib/language";
import { Droplets, Flame, Plus, Utensils } from "lucide-react";

type DailyNutrition = { calories: number; protein: number; waterMl: number };

export const NutritionSummary = ({ nutrition, loading, onOpen }: {
  nutrition?: DailyNutrition; loading: boolean; onOpen: () => void;
}) => {
  const { t, locale } = useLanguage();
  return (
  <section className="w-full rounded-xl border border-line bg-surface p-4" aria-labelledby="home-nutrition-title" aria-busy={loading}>
    <header className="flex items-center justify-between gap-3">
      <h2 id="home-nutrition-title" className="flex items-center gap-2 text-sm font-semibold">
        <Utensils size={17} className="text-accent" aria-hidden="true" />{t("Today’s nutrition")}
      </h2>
      <button type="button" onClick={onOpen} className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-accent hover:bg-soft">
        <Plus size={15} aria-hidden="true" />{t("Log food")}
      </button>
    </header>
    <dl className="mt-3 grid grid-cols-3 gap-3">
      {[
        { label: t("Calories"), value: nutrition?.calories.toLocaleString(locale), unit: "kcal", Icon: Flame },
        { label: t("Protein"), value: nutrition ? Math.round(nutrition.protein).toString() : undefined, unit: "g", Icon: Utensils },
        { label: t("Water"), value: nutrition ? (nutrition.waterMl / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }) : undefined, unit: "L", Icon: Droplets },
      ].map(({ label, value, unit, Icon }) => <div className="min-w-0" key={label}>
        <dt className="flex items-center gap-1 text-[11px] text-muted"><Icon size={12} aria-hidden="true" />{label}</dt>
        <dd className="mt-2 text-xl font-semibold tabular-nums">{loading ? "—" : value ?? "—"}{!loading && value !== undefined && <span className="ml-1 text-[10px] font-normal text-muted">{unit}</span>}</dd>
      </div>)}
    </dl>
    {!loading && nutrition && !nutrition.calories && !nutrition.protein && !nutrition.waterMl && <p className="mt-3 text-xs text-muted">{t("Log your first meal or water for today.")}</p>}
    {!loading && !nutrition && <p className="mt-3 text-xs text-muted">{t("Your daily log is available in Nutrition.")}</p>}
  </section>
);
};
