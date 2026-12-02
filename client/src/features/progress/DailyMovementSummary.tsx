import { StepsEditor } from "../runs/StepsEditor";
import { Pencil } from "lucide-react";
import { useToday } from "../../lib/date-context";
import { useDataRevision } from "../../lib/data-sync";
import { useEffect, useState } from "react";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { Feedback } from "../../components/common/Feedback";

type Movement = { steps: number; goal: number | null };
export const DailyMovementSummary = ({ date }: { date: string }) => {
  const { api } = useApi();
  const today = useToday();
  const [editing, setEditing] = useState(false);
  const dataRevision = useDataRevision();
  const [data, setData] = useState<Movement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(null);
    api.request<{ data: Movement }>(`/reports/steps?date=${encodeURIComponent(date)}`).then((result) => { if (active) setData(result.data); }).catch((err) => { if (active) setError(err instanceof Error ? err.message : "Could not load daily movement"); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, date, dataRevision]);
  return <section className="movement-readonly-summary"><header><h3>Steps overview</h3><div className="flex items-center gap-3"><span>{prettyDate(date)}</span><button type="button" className="inline-flex min-h-10 items-center gap-2 text-xs" disabled={date > today} onClick={() => setEditing(true)} aria-label="Edit steps for selected date"><Pencil size={15} />Edit steps</button></div></header><Feedback error={error} /><dl><div><dt>Steps recorded</dt><dd>{loading || error ? "—" : data?.steps.toLocaleString() ?? "0"}<small>steps</small></dd></div><div><dt>Daily goal</dt><dd>{loading || error ? "—" : data?.goal?.toLocaleString() ?? "Not set"}{data?.goal != null && <small>steps</small>}</dd></div></dl><StepsEditor open={editing} initialDate={date} onOpenChange={setEditing} /></section>;
};
