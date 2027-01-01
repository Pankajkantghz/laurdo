import { useEffect, useState } from "react";
import { useApi } from "../../lib/api-context";
import { RunMap } from "../run-tracker/RunMap";
import type { RoutePoint } from "../run-tracker/types";
import { gpsActivities, type GpsActivityType } from "../../lib/activity-types";
import "../run-tracker/run-theme.css";

export function FeedRunMap({ id, activity = "RUN" }: { id: string; activity?: GpsActivityType }) {
  const { api } = useApi();
  const [points, setPoints] = useState<RoutePoint[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setPoints(null);
    setFailed(false);
    void api.request<{ data: { routePoints: RoutePoint[] | null } }>(`/runs/${id}/route`, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setPoints(data.routePoints ?? []); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [api, id]);
  if (!points?.length) return <p role="status" className="px-4 py-3 text-xs text-muted">
    {failed ? "Couldn’t load the route." : points ? "No GPS route recorded." : "Loading route…"}
  </p>;
  return <div role="region" aria-label={`${gpsActivities[activity].heading} route map`} className="run-theme relative isolate h-[clamp(160px,42vw,260px)] w-full overflow-hidden">
    <RunMap points={points} position={null} history staticMap />
  </div>;
}
