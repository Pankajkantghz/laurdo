import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, Share2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";
import { useLanguage } from "../../lib/language";
import { shiftDay } from "./workout-analytics-data";
import { trainingStatementCsv, type TrainingStatement } from "./training-statement-data";

export function TrainingStatementPage() {
  const { api } = useApi();
  const { t, locale } = useLanguage();
  const [params] = useSearchParams();
  const [initial] = useState(() => {
    const validDate = (value: string | null): value is string => {
      if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const date = new Date(value + "T00:00:00Z");
      return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    const start = params.get("from"); const end = params.get("to");
    if (validDate(start) && validDate(end) && start <= end) return { from: start, to: end };
    const to = todayKey(); return { from: shiftDay(to, -6), to };
  });
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [range, setRange] = useState(initial);
  const [statement, setStatement] = useState<TrainingStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [shareError, setShareError] = useState("");
  const valid = Boolean(from && to && from <= to);
  const current = statement?.from === from && statement?.to === to;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(""); setShareError("");
    api.request<{ data: TrainingStatement }>(`/reports/training-statement?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`, { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setStatement(result.data); })
      .catch(err => { if (!controller.signal.aborted) { setStatement(null); setError(err instanceof Error ? err.message : "Could not load statement."); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [api, range]);

  const grouped = useMemo(() => {
    const days = new Map<string, NonNullable<TrainingStatement["rows"]>>();
    for (const row of statement?.rows ?? []) {
      const rows = days.get(row.date) ?? [];
      rows.push(row); days.set(row.date, rows);
    }
    return days;
  }, [statement]);
  const number = (value: number | null) => value == null ? "—" : value.toLocaleString(locale, { maximumFractionDigits: 2 });
  const makeFile = () => new File([trainingStatementCsv(statement!)], `laurdo-training-${statement!.from}-to-${statement!.to}.csv`, { type: "text/csv;charset=utf-8" });
  const download = () => {
    if (!statement || !current) return;
    const file = makeFile();
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const share = async () => {
    if (!statement || !current) return;
    const file = makeFile();
    if (!navigator.canShare?.({ files: [file] })) {
      setShareError(t("File sharing is unavailable on this device. Download the CSV to share it."));
      return;
    }
    try { await navigator.share({ files: [file], title: t("Training statement") }); }
    catch (err) { if (!(err instanceof DOMException && err.name === "AbortError")) setShareError(t("Sharing failed. You can download the CSV instead.")); }
  };

  return <main className="mx-auto grid w-full min-w-0 max-w-3xl gap-4">
    <header className="flex items-center gap-3">
      <Link to="/insights/gym" aria-label={t("Back to workout insights")} className="grid size-11 shrink-0 place-items-center bg-surface text-accent"><ArrowLeft size={19} /></Link>
      <h1 className="text-xl font-semibold">{t("Training statement")}</h1>
    </header>
    <form className="grid gap-3 bg-surface p-4" onSubmit={event => { event.preventDefault(); if (valid) setRange({ from, to }); }}>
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
        <dl className="grid grid-cols-3 gap-2">
          {([[t("Training days"), statement.summary.trainingDays], [t("Total sets"), statement.summary.totalSets], [t("Volume (kg)"), statement.summary.totalVolume]] as const).map(([label, value]) =>
            <div key={label} className="min-w-0 bg-soft p-2 sm:p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 wrap-anywhere text-lg font-bold tabular-nums">{number(value)}</dd></div>)}
        </dl>
      </section>
      <section className="grid gap-3">
        <h2 className="font-semibold">{t("Daily detail")}</h2>
        {!statement.rows.length && <p className="bg-surface p-4 text-sm text-muted">{t("No completed workout sets in this date range.")}</p>}
        {statement.dayTotals.map(day => <article key={day.date} className="min-w-0 bg-surface p-3 sm:p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">{day.date}</h3>
            <p className="text-xs text-muted">{number(day.sets)} {t("sets")} · {number(day.volume)} kg</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-muted"><tr>{["Exercise", "Muscle", "Set", "Reps / time", "Weight", "Volume"].map(label => <th key={label} className="whitespace-nowrap px-2 py-2 font-medium">{t(label)}</th>)}</tr></thead>
              <tbody>{grouped.get(day.date)?.map((row, index) => <tr key={index} className="border-t border-line/50">
                <td className="min-w-28 px-2 py-2 font-medium">{row.exercise}</td><td className="px-2 py-2 text-muted">{t(row.muscle)}</td>
                <td className="px-2 py-2">{row.set}</td><td className="whitespace-nowrap px-2 py-2">{row.seconds != null ? number(row.seconds) + " s" : number(row.reps)}</td>
                <td className="whitespace-nowrap px-2 py-2">{row.weight != null ? number(row.weight) + " kg" : row.bodyweight ? t("Bodyweight") : "—"}</td>
                <td className="whitespace-nowrap px-2 py-2">{row.volume != null ? number(row.volume) + " kg" : "—"}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </article>)}
      </section>
      {statement.rows.length > 0 && <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={download} className="inline-flex min-h-11 items-center justify-center gap-2 bg-action text-sm font-semibold text-on-bright"><Download size={16} />{t("Download CSV")}</button>
        <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center justify-center gap-2 bg-soft text-sm font-semibold"><Share2 size={16} />{t("Share CSV")}</button>
      </div>}
      {shareError && <p role="status" className="text-xs text-muted">{shareError}</p>}
    </>}
    {statement && !current && !loading && <p className="text-xs text-muted">{t("Preview the updated dates to export this range.")}</p>}
  </main>;
}
