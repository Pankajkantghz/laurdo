import { useReportDate } from "../../lib/date-context";
import { notify } from "../../lib/notifications";
import { CalendarDays } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { NutritionSection, nutrientFields, type Nutrition } from "./NutritionSection";
import { Feedback } from "../../components/common/Feedback";
import { Field } from "../../components/common/Field";
import { Button } from "../../components/ui/button";
import { useApi } from "../../lib/api-context";
import { todayKey } from "../../lib/api";

type NutritionReport = { dailyNutrition: Nutrition; nutritionHistory: { from: string; to: string; days: number; totals: Record<string, number>; averages: Record<string, number>; entries: Nutrition[] } };
export const NutritionPage = () => {
  const { api } = useApi();
  const [dirty, setDirty] = useState(false);
  const [date, setDate] = useReportDate(dirty);
  const [report, setReport] = useState<NutritionReport | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true); setError(null);
    try {
      const result = await api.request<{ data: NutritionReport }>(`/reports/progress?date=${encodeURIComponent(date)}`);
      if (currentRequest !== requestId.current) return;
      setReport(result.data);
      setDraft(Object.fromEntries(nutrientFields.map(({ key }) => [key, String(result.data.dailyNutrition[key])])));
    } catch (err) { if (currentRequest === requestId.current) setError(err instanceof Error ? err.message : "Could not load nutrition"); }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [api, date]);
  useEffect(() => { void load(); return () => { requestId.current += 1; }; }, [load]);
  const selectDate = (value: string) => { setDirty(false); setDate(value); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setLoading(true); setError(null);
    try {
      await api.request(`/reports/nutrition?date=${encodeURIComponent(date)}`, { method: "PUT", body: JSON.stringify(Object.fromEntries(nutrientFields.map(({ key }) => [key, Number(draft[key] || 0)]))) });
      setDirty(false);
      notify.success("Daily nutrition saved."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save nutrition"); }
    finally { setLoading(false); }
  };
  return <div className="progress-page nutrition-standalone-page"><header className="progress-heading"><div><h1>Nutrition</h1><p>Your daily intake and targets, at a glance.</p></div><div className="progress-date-bar"><Field label="Date" type="date" value={date} onChange={(event) => { if (event.target.value) selectDate(event.target.value); }} /><Button variant="outline" onClick={() => selectDate(todayKey())}><CalendarDays size={15} aria-hidden="true" />Today</Button></div></header><Feedback error={error} loading={loading} />{report && <NutritionSection intake={report.dailyNutrition} history={report.nutritionHistory} date={date} draft={draft} loading={loading} updateField={(key, value) => { setDirty(true); setDraft(current => ({ ...current, [key]: value })); }} save={save} selectDate={selectDate} />}</div>;
};
