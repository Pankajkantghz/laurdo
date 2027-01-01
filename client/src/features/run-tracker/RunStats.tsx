import type { GpsActivityType } from "../../lib/activity-types";
import { averageSpeedKmh, clockText, paceText, runDistanceText } from "./gps-utils";

export function RunStats({ activity, heading, seconds, distanceKm, status }: {
  activity: GpsActivityType; heading: string; seconds: number; distanceKm: number; status: string;
}) {
  const swimming = activity === "SWIMMING";
  const rowing = activity === "ROWING";
  const showSpeed = activity === "CYCLING" || activity === "SKATING";
  const average = averageSpeedKmh(distanceKm, seconds * 1000);
  if (rowing) return <div>
    <div className="mb-3 flex items-center justify-between gap-2">
      <h1 className="truncate text-sm font-semibold">{heading}</h1>
      <span className="bg-surface px-2 py-1 text-[11px] font-semibold text-accent" role="status">{status}</span>
    </div>
    <div className="bg-surface px-4 py-3 text-center">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Average split / 500 m</p>
      <p className="mt-1 text-[38px] font-bold leading-none tabular-nums">{paceText(seconds, distanceKm, 0.5)}</p>
    </div>
    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
      {[["Time", clockText(seconds)], ["Distance (km)", runDistanceText(distanceKm)], ["Speed (km/h)", average?.toFixed(1) ?? "—"]].map(([label, value]) => <div key={label}>
        <p className="text-xl font-bold tabular-nums">{value}</p><p className="mt-1 text-[10px] text-muted">{label}</p>
      </div>)}
    </div>
  </div>;
  const metrics = [
    ["Time", clockText(seconds)],
    showSpeed ? ["Avg speed (km/h)", average?.toFixed(1) ?? "—"]
      : [rowing ? "Avg split (/500 m)" : swimming ? "Avg pace (/100 m)" : "Avg pace (/km)", paceText(seconds, distanceKm, rowing ? 0.5 : swimming ? 0.1 : 1)],
    swimming ? ["Distance (m)", String(Math.round(distanceKm * 1000))] : ["Distance (km)", runDistanceText(distanceKm)],
  ];
  return <div className="text-center">
    <h1 className="mb-3 text-sm font-semibold">{heading}</h1>
    <div className="grid grid-cols-3 gap-2">
      {metrics.map(([label, value]) => <div key={label}>
        <p className="text-[clamp(22px,7vw,30px)] leading-none font-bold tabular-nums">{value}</p>
        <p className="run-muted mt-1.5 text-[10px] uppercase">{label}</p>
      </div>)}
    </div>
    <p role="status" className="sr-only">{status}</p>
  </div>;
}
