import { useEffect, useMemo, useState } from "react";
import { useApi } from "../../lib/api-context";

export type RunInsightMetrics = {
  id: string;
  splits: { km: number; seconds: number }[];
  efforts: { distanceKm: number; seconds: number }[];
  maxAltitudeM?: number | null;
};

export function useRunPeriodMetrics(ids: string[]) {
  const { api } = useApi();
  const key = ids.join(",");
  const [state, setState] = useState<{ key: string; rows: RunInsightMetrics[]; loading: boolean; error: boolean }>(
    { key: "", rows: [], loading: false, error: false });
  useEffect(() => {
    const controller = new AbortController();
    const requested = key ? key.split(",") : [];
    if (!requested.length) return () => controller.abort();
    setState({ key, rows: [], loading: true, error: false });
    const batches = Array.from({ length: Math.ceil(requested.length / 20) }, (_, i) => requested.slice(i * 20, (i + 1) * 20));
    void Promise.all(batches.map(batch => api.request<{ data: RunInsightMetrics[] }>("/runs/insights", {
      method: "POST", body: JSON.stringify({ ids: batch }), signal: controller.signal,
    }))).then(results => {
      if (!controller.signal.aborted) setState({ key, rows: results.flatMap(result => result.data), loading: false, error: false });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ key, rows: [], loading: false, error: true });
    });
    return () => controller.abort();
  }, [api, key]);
  return useMemo(() => state.key === key ? state : { key, rows: [], loading: Boolean(key), error: false }, [state, key]);
}
