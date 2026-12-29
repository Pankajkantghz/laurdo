import { useEffect, useState } from "react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { averageSpeedKmh, clockText, estimateRoutePeakKmh } from "./gps-utils";
import type { RunEntry } from "./running-week";
import type { RoutePoint } from "./types";
import { RunSpeedChart } from "./RunSpeedChart";
import { RunMap } from "./RunMap";
import "./run-theme.css";

type RouteDetails = {
  routePoints: RoutePoint[] | null;
  activeMs?: number | null;
  maxSpeedKmh?: number | null;
  title?: string | null;
  description?: string | null;
  activityTag?: string | null;
  effort?: number | null;
  privateNotes?: string | null;
  gear?: string | null;
};

export function RunRouteDialog({ run, close }: { run: RunEntry; close: () => void }) {
  const { api } = useApi();
  const [route, setRoute] = useState<RouteDetails | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setRoute(null);
    setError("");
    if (!run.hasRoute) return;
    const controller = new AbortController();
    api.request<{ data: RouteDetails }>("/runs/" + run.id + "/route", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRoute(data); })
      .catch(() => { if (!controller.signal.aborted) setError("Couldn’t load the GPS route."); });
    return () => controller.abort();
  }, [api, run.id, run.hasRoute]);

  const average = averageSpeedKmh(run.distanceKm, route?.activeMs ?? run.durationSeconds * 1000);
  const points = route?.routePoints;
  const peak = route?.maxSpeedKmh ?? (points ? estimateRoutePeakKmh(points) : null);
  const estimated = route?.maxSpeedKmh == null && peak != null;
  return <Dialog open className="run-theme run-dialog" popup={!run.hasRoute} onOpenChange={open => { if (!open) close(); }} title="Run details">
    {route?.title && <h3 className="mb-2 text-xl font-semibold">{route.title}</h3>}
    <p className="mb-3 text-sm text-muted">{prettyDate(run.ranAt)} · {Number(run.distanceKm).toFixed(2)} km · {clockText(run.durationSeconds)}</p>
    <div className="mb-3 grid grid-cols-2 gap-3 text-sm">
      <div className="run-metric run-rule border-b py-3">
        Average speed
        <p className="text-2xl font-bold tabular-nums">{average?.toFixed(1) ?? "—"} <span className="text-xs">km/h</span></p>
      </div>
      <div className="run-metric run-rule border-b py-3">
        {estimated ? "Est. max speed" : "Max speed"}
        <p className="text-2xl font-bold tabular-nums">{peak?.toFixed(1) ?? "—"} <span className="text-xs">km/h</span></p>
      </div>
    </div>
    {points?.length ? <RunSpeedChart key={run.id} points={points} average={average} /> : null}
    {points?.length ? <div className="relative z-0 h-[min(55dvh,440px)] overflow-hidden rounded-xl">
      <RunMap points={points} position={null} history />
    </div> : <p role="status" className="text-sm text-muted">{error || (run.hasRoute && !route ? "Loading route…" : "No GPS route recorded.")}</p>}
    {route && <div className="mt-4 grid gap-2 text-sm">
      {route.description && <p className="whitespace-pre-wrap">{route.description}</p>}
      {route.activityTag && <p>Activity tag · {route.activityTag}</p>}
      {route.effort != null && <p>Effort · {route.effort}/10</p>}
      {route.gear && <p>Gear · {route.gear}</p>}
      {route.privateNotes && <p className="whitespace-pre-wrap"><strong>Private notes</strong><br />{route.privateNotes}</p>}
    </div>}
  </Dialog>;
}
