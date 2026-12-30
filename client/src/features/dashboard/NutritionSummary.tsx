import { useLanguage } from "../../lib/language";
import { Droplets, Flame, Plus, Utensils } from "lucide-react";
import { useEffect, useState } from "react";
import { useApi } from "../../lib/api-context";

type DailyNutrition = { calories: number; protein: number; carbs?: number; fat?: number; fibre?: number; waterMl: number; missingNutrients?: string[] };
type HomeGoals = { calories?: number; protein?: number; carbs?: number; fat?: number; fibre?: number };

function CompactNutrition({ nutrition, loading, onOpen }: {
  nutrition?: DailyNutrition; loading: boolean; onOpen: () => void;
}) {
  const { t, locale } = useLanguage();
  const { api, user } = useApi();
  const [goals, setGoals] = useState<HomeGoals>({});
  useEffect(() => {
    let active = true;
    const update = async () => {
      let custom: HomeGoals | null = null;
      try {
        const raw = localStorage.getItem(`laurdo.nutrition-goals.${user?.id ?? "guest"}`);
        if (raw !== null) custom = JSON.parse(raw);
      } catch { /* Storage may be unavailable. */ }
      if (custom) { if (active) setGoals(custom); return; }
      setGoals({});
      try {
        const { data } = await api.request<{ data: { suggested: HomeGoals | null } }>("/auth/me/nutrition-suggestion");
        if (active && data?.suggested) setGoals(data.suggested);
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
  const progress = goal && calories !== undefined && !partial ? Math.min(100, Math.max(0, calories / goal * 100)) : 0;
  return <section aria-label={t("Today’s nutrition")} aria-busy={loading} className="w-full">
    <button type="button" onClick={onOpen} className="home-calorie-card block w-full p-4 text-left">
      <span className="flex items-center justify-between gap-2">
        <span>
          <span className="block text-xs font-medium">{t(remaining === null ? "Calories logged" : remaining < 0 ? "Calories above target" : "Calories left")}</span>
          <strong className="mt-1 block text-[clamp(32px,12vw,48px)] font-bold leading-tight tabular-nums">{loading || calories === undefined ? "—" : format(remaining === null ? calories : Math.abs(remaining))}</strong>
          <span className="mt-1 block text-xs">{calories === undefined ? "—" : format(calories)} kcal {t("eaten")}{partial ? " · " + t("Partial") : ""}</span>
        </span>
        <span className="home-calorie-ring" aria-hidden="true" style={{ background: `conic-gradient(white ${progress}%, rgb(0 0 0 / .2) 0)` }}><span style={{ transform: `rotate(${progress * 3.6}deg)` }} /></span>
      </span>
      <span className="mt-4 grid grid-cols-4 gap-2">
        {([["Protein", "protein"], ["Carbs", "carbs"], ["Fat", "fat"], ["Fibre", "fibre"]] as const).map(([label, key]) => {
          const value = nutrition?.[key];
          const target = goals[key];
          const incomplete = nutrition?.missingNutrients?.includes(key);
          return <span key={key} className="min-w-0">
            <span className="block text-[11px]">{t(label)}</span>
            <strong className="mt-0.5 block text-xs tabular-nums">{value === undefined ? "—" : format(value)}{target ? ` / ${format(target)}` : ""} g{incomplete ? "*" : ""}</strong>
            <span className="mt-1 block h-1 bg-black/20" aria-hidden="true"><span className="block h-full bg-white" style={{ width: `${target && value !== undefined ? Math.min(100, Math.max(0, value / target * 100)) : 0}%` }} /></span>
          </span>;
        })}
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
