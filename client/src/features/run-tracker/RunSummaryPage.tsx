import { BackButton } from "../../components/common/BackButton";
import { useState } from "react";
import { RunSpeedChart } from "./RunSpeedChart";
import { RunRoutePreview } from "./RunRoutePreview";
import { clockText, paceText, runDistanceText } from "./gps-utils";
import type { RoutePoint } from "./types";
import { gpsActivities, type GpsActivityType } from "../../lib/activity-types";

export function RunSummaryPage({ activity = "RUN", points, average, peak, splits, distanceKm, seconds, elevationM, onContinue, onLeave, onDiscard }: {
  activity?: GpsActivityType;
  points: RoutePoint[]; average: number | null; peak: number | null; splits: number[];
  distanceKm: number; seconds: number; elevationM: number | null;
  onContinue: () => void; onLeave: () => void; onDiscard: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const { name, maxMetersPerSecond } = gpsActivities[activity];
  const label = name[0].toUpperCase() + name.slice(1);
  const swimming = activity === "SWIMMING";
  const showPace = activity !== "CYCLING" && activity !== "SKATING";
  return <section className="run-theme run-summary fixed inset-0 z-50 flex flex-col" aria-label={`${label} complete`}>
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[480px] px-5 pt-4">
        <header className="mb-5 flex items-center gap-3 pt-[env(safe-area-inset-top)]">
          <BackButton onClick={() => setConfirm(true)} />
          <h1 className="text-2xl font-semibold">{label} complete</h1>
        </header>
        <div className="mb-4"><RunRoutePreview points={points} /></div>
        <div className="grid grid-cols-2 gap-4 border-b border-line pb-3">
          {[["Average speed", average], ["Max speed", peak]].map(([label, value]) => <div key={String(label)}>
            <p className="run-muted text-[11px] uppercase tracking-wider">{label}</p>
            <p className="text-[38px] leading-tight font-semibold tabular-nums">{typeof value === "number" ? value.toFixed(1) : "—"}</p>
            <p className="run-muted text-xs">km/h</p>
          </div>)}
        </div>
        <div className="mt-3"><RunSpeedChart points={points} average={average} maxMetersPerSecond={maxMetersPerSecond} initialInspect /></div>
        <section className="run-rule border-y py-3">
          <h2 className="mb-3 text-base font-semibold">{label} summary</h2>
          <div className="grid grid-cols-3 gap-y-3 text-center">
            {[
              [swimming ? `${Math.round(distanceKm * 1000)} m` : `${runDistanceText(distanceKm)} km`, "Distance"],
              ...(showPace ? [[paceText(seconds, distanceKm, activity === "ROWING" ? 0.5 : swimming ? 0.1 : 1), activity === "ROWING" ? "Avg split (/500 m)" : swimming ? "Avg pace (/100 m)" : "Avg pace (/km)"]] : []),
              [clockText(seconds), "Time"],
              ...(!swimming ? [[elevationM == null ? "—" : Math.round(elevationM) + " m", "Elevation gain"]] : []),
            ].map(([value, label]) => <div key={label}>
              <p className="font-semibold tabular-nums">{value}</p>
              <p className="run-muted text-[10px] uppercase">{label}</p>
            </div>)}
          </div>
        </section>
        {splits.length > 0 && <section className="run-rule border-y py-3" aria-label="Kilometre splits">
          <h2 className="text-sm font-semibold">Kilometre splits</h2>
          {splits.map((seconds, index) => <div key={index} className="flex justify-between py-1 text-sm"><span>Km {index + 1}</span><span>{clockText(Math.round(seconds))}</span></div>)}
        </section>}
      </div>
    </div>
    <footer className="mx-auto w-full max-w-[480px] shrink-0 px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3">
      <button type="button" onClick={onContinue} className="run-primary min-h-[52px] w-full text-sm font-semibold">Review and save</button>
    </footer>
    {confirm && <div className="fixed inset-0 z-[1100] grid place-items-center bg-black/70 p-5">
      <div role="dialog" aria-modal="true" aria-label={`Leave ${name}`} className="w-full max-w-sm border border-line bg-canvas p-5">
        <h2 className="text-lg font-semibold">Leave this {name}?</h2>
        <p className="run-muted my-3 text-sm">Keep the draft to save later or discard the recording.</p>
        <div className="grid gap-2">
          <button className="run-primary min-h-11" onClick={onLeave}>Keep draft and leave</button>
          <button className="run-secondary min-h-11" onClick={onDiscard}>Discard {name}</button>
          <button className="min-h-11" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
