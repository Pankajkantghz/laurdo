import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { RunMap } from "./RunMap";
import { RunSpeedChart } from "./RunSpeedChart";
import { clockText } from "./gps-utils";
import type { RoutePoint } from "./types";

export function RunSummaryPage({ points, average, peak, splits, onContinue, onLeave, onDiscard }: {
  points: RoutePoint[]; average: number | null; peak: number | null; splits: number[];
  onContinue: () => void; onLeave: () => void; onDiscard: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  return <section className="run-theme run-summary fixed inset-0 z-50 flex flex-col" aria-label="Run complete">
    <div className="min-h-0 flex-1 overflow-y-auto">
      <header className="relative h-[clamp(160px,31dvh,300px)] overflow-hidden bg-[#303030]">
        {points.length > 0 && <div className="absolute inset-0">
          <RunMap points={points} position={null} history plain />
        </div>}
        <button type="button" onClick={() => setConfirm(true)} aria-label="Back" className="run-map-control absolute top-[max(14px,env(safe-area-inset-top))] left-4 z-[1000]"><ArrowLeft size={17} /></button>
        <h1 className="absolute inset-x-0 bottom-3 z-[900] bg-black/40 px-6 py-2 text-[30px] font-normal">Run complete</h1>
      </header>
      <div className="mx-auto w-full max-w-[480px] px-5 pt-4">
        <div className="grid grid-cols-2 gap-4 border-b border-[#3c3c3c] pb-3">
          {[["Average speed", average], ["Max speed", peak]].map(([label, value]) => <div key={String(label)}>
            <p className="run-muted text-[11px] uppercase tracking-wider">{label}</p>
            <p className="text-[38px] leading-tight font-semibold tabular-nums">{typeof value === "number" ? value.toFixed(1) : "—"}</p>
            <p className="run-muted text-xs">km/h</p>
          </div>)}
        </div>
        <div className="mt-3"><RunSpeedChart points={points} average={average} initialInspect /></div>
        {splits.length > 0 && <section className="run-rule border-y py-3" aria-label="Kilometre splits">
          <h2 className="text-sm font-semibold">Kilometre splits</h2>
          {splits.map((seconds, index) => <div key={index} className="flex justify-between py-1 text-sm"><span>Km {index + 1}</span><span>{clockText(Math.round(seconds))}</span></div>)}
        </section>}
      </div>
    </div>
    <footer className="mx-auto w-full max-w-[480px] shrink-0 px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-3">
      <p className="run-muted mb-4 text-center text-[11px] leading-relaxed">Keep the tracker open for offline GPS. Saving needs a connection. Screen lock or switching apps pauses web tracking.</p>
      <button type="button" onClick={onContinue} className="run-primary min-h-[52px] w-full text-sm font-semibold">Save run</button>
    </footer>
    {confirm && <div className="fixed inset-0 z-[1100] grid place-items-center bg-black/70 p-5">
      <div role="dialog" aria-modal="true" aria-label="Leave run" className="w-full max-w-sm border border-[#555] bg-[#131414] p-5">
        <h2 className="text-lg font-semibold">Leave this run?</h2>
        <p className="run-muted my-3 text-sm">Keep the draft to save later or discard the recording.</p>
        <div className="grid gap-2">
          <button className="run-primary min-h-11" onClick={onLeave}>Keep draft and leave</button>
          <button className="run-secondary min-h-11" onClick={onDiscard}>Discard run</button>
          <button className="min-h-11" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
