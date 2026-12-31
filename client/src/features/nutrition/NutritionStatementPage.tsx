import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, Share2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";
import { useLanguage } from "../../lib/language";
import { nutritionStatementCsv, type NutritionStatement } from "./nutrition-statement-data";

const validDate = (value: string | null): value is string => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const weekStart = (end: string) => {
  const date = new Date(end + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - 6);
  return date.toISOString().slice(0, 10);
};

export function NutritionStatementPage() {
  const { api } = useApi();
  const { t, locale } = useLanguage();
  const [params] = useSearchParams();
  const [initial] = useState(() => {
    const from = params.get("from"), to = params.get("to");
    if (validDate(to) && params.get("all") === "1") return { from: to, to, all: true };
    if (validDate(from) && validDate(to) && from <= to) return { from, to, all: false };
    const end = todayKey();
    return { from: weekStart(end), to: end, all: false };
  });
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [range, setRange] = useState(initial);
  const [statement, setStatement] = useState<NutritionStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [shareError, setShareError] = useState("");
  const valid = Boolean(validDate(from) && validDate(to) && from <= to);
  const current = statement?.from === from && statement?.to === to;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setShareError("");
    const query = range.all ? `date=${range.to}&range=ALL` : `from=${range.from}&to=${range.to}`;
    api.request<{ data: NutritionStatement }>(`/reports/nutrition/statement?${query}`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        if (range.all) {
          setFrom(data.from);
          setRange({ from: data.from, to: data.to, all: false });
        } else setStatement(data);
      })
      .catch(err => { if (!controller.signal.aborted) { setStatement(null); setError(err instanceof Error ? err.message : "Could not load statement."); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, range]);

  const grouped = useMemo(() => {
    const days = new Map<string, NutritionStatement["foods"]>();
    for (const food of statement?.foods ?? []) {
      const rows = days.get(food.date) ?? [];
      rows.push(food); days.set(food.date, rows);
    }
    return days;
  }, [statement]);
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2 });
  const makeFile = () => new File([nutritionStatementCsv(statement!)], `laurdo-nutrition-${statement!.from}-to-${statement!.to}.csv`, { type: "text/csv;charset=utf-8" });
  const download = () => {
    if (!statement || !current) return;
    const file = makeFile(), url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const share = async () => {
    if (!statement || !current) return;
    const file = makeFile();
    if (!navigator.canShare?.({ files: [file] })) {
      setShareError(t("File sharing is unavailable on this device. Download the CSV to share it.")); return;
    }
    try { await navigator.share({ files: [file], title: t("Nutrition statement") }); }
    catch (err) { if (!(err instanceof DOMException && err.name === "AbortError")) setShareError(t("Sharing failed. You can download the CSV instead.")); }
  };
  const metrics = [
    ["Calories (kcal)", "calories"], ["Protein (g)", "protein"], ["Carbs (g)", "carbs"],
    ["Fat (g)", "fat"], ["Fibre (g)", "fibre"], ["Water (ml)", "waterMl"],
  ] as const;

  return <main className="mx-auto grid w-full min-w-0 max-w-3xl gap-4">
    <header className="flex items-center gap-3">
      <Link to="/insights/nutrition" aria-label={t("Back to nutrition insights")} className="grid size-11 shrink-0 place-items-center bg-surface text-accent"><ArrowLeft size={19} /></Link>
      <h1 className="text-xl font-semibold">{t("Nutrition statement")}</h1>
    </header>
    <form className="grid gap-3 bg-surface p-4" onSubmit={event => { event.preventDefault(); if (valid) setRange({ from, to, all: false }); }}>
      <h2 className="font-semibold">{t("Custom date range")}</h2>
      <div className="grid grid-cols-2 gap-2">
        {([[t("From date"), from, setFrom], [t("To date"), to, setTo]] as const).map(([label, value, setter]) =>
          <label key={label} className="grid min-w-0 gap-1 text-xs text-muted">{label}
            <input type="date" required value={value} onChange={event => setter(event.target.value)} className="min-h-11 min-w-0 w-full bg-canvas px-2 text-sm text-ink" />
          </label>)}
      </div>
      {!valid && <p role="alert" className="text-xs text-muted">{t("From date must be on or before To date.")}</p>}
      <button type="submit" disabled={!valid || loading} className="min-h-11 bg-action text-sm font-semibold text-on-bright disabled:opacity-50">{t("Preview statement")}</button>
    </form>
    {loading && <p role="status" className="text-sm text-muted">{t("Loading statement…")}</p>}
    {error && <p role="alert" className="bg-surface p-4 text-sm text-muted">{error}</p>}
    {statement && !loading && current && <>
      <section className="grid gap-3 bg-surface p-4">
        <h2 className="font-semibold">{t("Period summary")}</h2>
        <p className="text-xs text-muted">{statement.from} – {statement.to}</p>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="bg-soft p-3"><dt className="text-xs text-muted">{t("Logged days")}</dt><dd className="mt-1 text-lg font-bold">{number(statement.days.length)}</dd></div>
          {metrics.map(([label, key]) => <div key={key} className="bg-soft p-3">
            <dt className="text-xs text-muted">{t(label)}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{number(statement.summary[key])}</dd>
          </div>)}
        </dl>
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold">{t("Daily detail")}</h2>
        {!statement.days.length && !statement.foods.length && <p className="bg-surface p-4 text-sm text-muted">{t("No nutrition logs in this date range.")}</p>}
        {statement.days.map(day => <article key={day.date} className="grid min-w-0 gap-3 bg-surface p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">{day.date}</h3>
            <strong className="text-accent">{number(day.calories)} kcal</strong>
          </div>
          <p className="text-xs text-muted">{number(day.protein)} g protein · {number(day.carbs)} g carbs · {number(day.fat)} g fat · {number(day.fibre)} g fibre · {number(day.waterMl)} ml water</p>
          {(grouped.get(day.date) ?? []).map((food, index) => <div key={index} className="flex items-center justify-between gap-2 bg-soft p-2">
            <div className="min-w-0"><strong className="block break-words text-sm">{food.name}</strong><span className="text-xs text-muted">{food.category} · {number(food.protein)} g P · {number(food.carbs)} g C · {number(food.fat)} g F</span></div>
            <span className="shrink-0 text-xs font-semibold">{number(food.calories)} kcal</span>
          </div>)}
          {day.missingNutrients.length > 0 && <p className="text-xs text-muted">{t("Partial nutrient data")}</p>}
        </article>)}
      </section>
      {(statement.days.length > 0 || statement.foods.length > 0) && <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={download} className="inline-flex min-h-11 items-center justify-center gap-2 bg-action text-sm font-semibold text-on-bright"><Download size={16} />{t("Download CSV")}</button>
        <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center justify-center gap-2 bg-soft text-sm font-semibold"><Share2 size={16} />{t("Share CSV")}</button>
      </div>}
      {shareError && <p role="status" className="text-xs text-muted">{shareError}</p>}
    </>}
    {statement && !current && !loading && <p className="text-xs text-muted">{t("Preview the updated dates to export this range.")}</p>}
  </main>;
}
