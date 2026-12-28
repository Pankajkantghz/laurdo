import { useEffect, useState } from "react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import type { RoutePoint } from "./types";
import { RunMap } from "./RunMap";

export function RunRouteDialog({ id, close }: { id: string; close: () => void }) {
  const { api } = useApi();
  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    api.request<{ data: { routePoints: RoutePoint[] | null } }>("/runs/" + id + "/route")
      .then(result => { if (!cancelled) { if (result.data.routePoints?.length) setPoints(result.data.routePoints); else setError("No GPS route is available."); } })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load route."); });
    return () => { cancelled = true; };
  }, [api, id]);
  return <Dialog open onOpenChange={open => { if (!open) close(); }} title="Run route">
    <div className="relative z-0 h-[min(55dvh,440px)] overflow-hidden rounded-xl">
      {points.length ? <RunMap points={points} position={null} history /> : <p role="status">{error || "Loading route…"}</p>}
    </div>
  </Dialog>;
}
