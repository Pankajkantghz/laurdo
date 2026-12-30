import { useLanguage } from "../../lib/language";
import { Droplets, Flame, Plus, Utensils } from "lucide-react";
import { useEffect, useState } from "react";
import { useApi } from "../../lib/api-context";

type DailyNutrition = { calories: number; protein: number; waterMl: number; missingNutrients?: string[] };

function CompactNutrition({ nutrition, loading, onOpen }: {
  nutrition?: DailyNutrition; loading: boolean; onOpen: () => void;
}) {
  const { t, locale } = useLanguage();
  const { api, user } = useApi();
  const [goals, setGoals] = useState<{ calories?: number; protein?: number }>({});
  useEffect(() => {
    let active = true;
    const update = async () => {
      let custom: { calories?: number; protein?: number } | null = null;
      try {
        const raw = localStorage.getItem(`laurdo.nutrition-goals.${user?.id ?? "guest"}`);
        if (raw !== null) custom = JSON.parse(raw);
      } catch { /* Storage may be unavailable. */ }
      if (custom) { if (active) setGoals(custom); return; }
      setGoals({});
      try {
        const { data } = await api.request<{ data: { details: { dailyCalorieTarget: number; proteinG: number } } | null }>("/targets/current");
        if (active && data) setGoals({ calories: data.details.dailyCalorieTarget, protein: data.details.proteinG });
      } catch { /* Logged totals remain available without a target. */ }
    };
    void update();
    return () => { active = false; };
  }, [api, user?.id]);
  const calories = nutrition?.calories;
  const goal = goals.calories && goals.calories > 0 ? goals.calories : undefined;
  const partial = nutrition?.missingNutrients?.includes("calories");
  const remaining = goal !== undefined && calories !== undefined && !partial ? goal - calories : null;
  const format = (value: number) => Math.round(value).toLocaleString(locale);
  return <section aria-label={t("Today’s nutrition")} aria-busy={loading} className="w-full">
    <button type="button" onClick={onOpen} className="block w-full bg-action p-4 text-left text-on-bright hover:bg-action-hover">
      <span className="block text-xs font-medium">{t(remaining === null ? "Calories logged" : remaining < 0 ? "Calories above target" : "Calories left")}</span>
      <strong className="mt-1 block text-[clamp(30px,9vw,44px)] font-bold leading-tight tabular-nums">{loading || calories === undefined ? "—" : format(remaining === null ? calories : Math.abs(remaining))}</strong>
      {goal && calories !== undefined && !partial && <span className="mt-2 block h-1.5 overflow-hidden bg-black/20" aria-hidden="true">
        <span className="block h-full bg-on-bright" style={{ width: `${Math.min(100, Math.max(0, calories / goal * 100))}%` }} />
      </span>}
      <span className="mt-2 flex flex-wrap justify-between gap-1 text-[11px] font-medium">
        <span>{calories === undefined ? "—" : goal ? `${format(calories)} / ${format(goal)} kcal` : `${format(calories)} kcal`}{partial ? " · " + t("Partial") : ""}</span>
        <span>{t("Protein")} {nutrition ? format(nutrition.protein) : "—"} g{goals.protein ? ` / ${format(goals.protein)} g` : ""}</span>
      </span>
    </button>
  </section>;
}

export const NutritionSummary = ({ nutrition, loading, onOpen, compact = false }: {
  nutrition?: DailyNutrition; loading: boolean; onOpen: () => void; compact?: boolean;
}) => {
  const { t, locale } = useLanguage();
  if (compact) return <CompactNutrition nutrition={nutrition} loading={loading} onOpen={onOpen} />;
  return (
  <section className="w-full rounded-panel bg-surface p-4" aria-labelledby="home-nutrition-title" aria-busy={loading}>
    <header className="flex items-center justify-between gap-3">
      <h2 id="home-nutrition-title" className="flex items-center gap-2 text-sm font-semibold">
        <Utensils size={17} className="text-accent" aria-hidden="true" />{t("Today’s nutrition")}
      </h2>
      <button type="button" onClick={onOpen} className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-accent hover:bg-soft">
        <Plus size={15} aria-hidden="true" />{t("Log food")}
      </button>
    </header>
    <dl className="mt-3 grid grid-cols-3 gap-2">
      {[
        { label: t("Calories"), value: nutrition?.calories.toLocaleString(locale), unit: "kcal", Icon: Flame, tone: "bg-action" },
        { label: t("Protein"), value: nutrition ? Math.round(nutrition.protein).toString() : undefined, unit: "g", Icon: Utensils, tone: "bg-lavender" },
        { label: t("Water"), value: nutrition ? (nutrition.waterMl / 1000).toLocaleString(locale, { maximumFractionDigits: 1 }) : undefined, unit: "L", Icon: Droplets, tone: "bg-mint" },
      ].map(({ label, value, unit, Icon, tone }) => <div className={`min-w-0 rounded-2xl px-2.5 py-3 text-on-bright ${tone}`} key={label}>
        <dt className="flex flex-wrap items-center gap-1 text-[11px] font-medium"><Icon size={12} aria-hidden="true" />{label}</dt>
        <dd className="mt-2 text-xl font-semibold tabular-nums">{loading ? "—" : value ?? "—"}{!loading && value !== undefined && <span className="ml-1 text-[10px] font-normal">{unit}</span>}</dd>
      </div>)}
    </dl>
    {!!nutrition?.missingNutrients?.length && <p className="mt-3 text-xs text-muted">Some nutrition totals are partial because food data is missing.</p>}
    {!loading && nutrition && !nutrition.missingNutrients?.length && !nutrition.calories && !nutrition.protein && !nutrition.waterMl && <p className="mt-3 text-xs text-muted">{t("Log your first meal or water for today.")}</p>}
    {!loading && !nutrition && <p className="mt-3 text-xs text-muted">{t("Your daily log is available in Nutrition.")}</p>}
  </section>
);
};
