import { useEffect, useState } from "react";
import { clockText, kilometreSplits } from "./gps-utils";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { ArrowLeft, LocateFixed } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { RunMap } from "./RunMap";
import { RunStats } from "./RunStats";
import { RunSpeedChart } from "./RunSpeedChart";
import { RunControls } from "./RunControls";
import { useRunTracker } from "./useRunTracker";

export function RunTrackerPage() {
  const { api, user } = useApi();
  const navigate = useNavigate();
  const location = useLocation();
  const fromHome = location.state?.fromRunningHome === true;
  const autoStart = useNavigationType() === "PUSH" && (fromHome || location.state?.startRun === true);
  const returnToRuns = () => fromHome ? navigate(-1) : navigate("/insights/runs", { replace: true });
  const run = useRunTracker(user?.id ?? "anonymous");
  const { state, start } = run;
  useEffect(() => {
    if (!autoStart || state !== "ready") return;
    // Let React finish mounting before registering a single GPS watcher.
    const timer = window.setTimeout(start, 0);
    return () => window.clearTimeout(timer);
  }, [autoStart, state, start]);
  const status = state === "tracking" ? (run.error ? "Searching for GPS…" : run.position ? "GPS connected" : "Waiting for GPS…")
    : state === "paused" ? "Run paused" : state === "finished" ? "Tracking stopped" : "Ready to run";
  const [focusKey, setFocusKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const splits = run.state === "finished" ? kilometreSplits(run.points) : [];
  const leave = () => {
    if (run.state === "ready") { returnToRuns(); return; }
    if (run.state === "tracking") run.pause();
    setConfirm(true);
  };
  const save = async () => {
    if (saving) return;
    if (run.distanceKm < 0.01 || run.seconds < 1) { setSaveError("At least 10 m of valid GPS distance and 1 second are needed to save."); return; }
    setSaving(true); setSaveError("");
    try {
      await api.request("/runs", { method: "POST", body: JSON.stringify({
        trackingId: run.trackingId, distanceKm: run.distanceKm, durationSeconds: run.seconds,
        activeMs: run.activeMs, maxSpeedKmh: run.maxSpeedKmh,
        elapsedSeconds: run.elapsedSeconds, elevationM: run.elevationM, routePoints: run.points,
        ranAt: new Date(run.startedAt).toISOString(),
      }) }, false);
      run.clear(); returnToRuns();
    } catch (e) {
      setSaveError(!navigator.onLine ? "Run kept on this device. Reconnect and tap Save run again." :
        e instanceof Error ? e.message : "Could not save run. Your draft is still available.");
    }
    finally { setSaving(false); }
  };
  return <section className="fixed inset-0 z-50 flex flex-col bg-canvas text-white" aria-label="Live run tracker">
    <div className="relative isolate min-h-0 flex-1">
      <RunMap points={run.points} position={run.position} focusKey={focusKey} />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex justify-between px-5 pt-[max(24px,env(safe-area-inset-top))]">
        <button onClick={leave} disabled={saving} className="pointer-events-auto flex h-11 items-center gap-2 rounded-full bg-canvas px-4 font-bold" aria-label="Back"><ArrowLeft size={17} />Run</button>
        <button onClick={() => setFocusKey(k => k + 1)} disabled={!run.position} className="pointer-events-auto grid size-11 place-items-center rounded-full bg-canvas disabled:opacity-60" aria-label="Recenter map"><LocateFixed size={20} /></button>
      </div>
    </div>
    <div className="relative z-10 mx-auto -mt-10 max-h-[65dvh] w-full max-w-[450px] overflow-y-auto px-5 pb-[max(24px,env(safe-area-inset-bottom))]">
      <RunStats seconds={run.seconds} distanceKm={run.distanceKm} elevationM={run.elevationM} speedKmh={run.speedKmh} averageSpeedKmh={run.averageSpeedKmh} maxSpeedKmh={run.maxSpeedKmh} finished={state === "finished"} status={status} />
      {state === "finished" && <div className="mt-3"><RunSpeedChart points={run.points} average={run.averageSpeedKmh} /></div>}
      {splits.length > 0 && <div className="mt-3"><h2 className="mb-2 text-sm font-bold">Kilometre splits</h2>
        {splits.map((s, i) => <div key={i} className="mb-1 flex justify-between rounded-full bg-[#303038] px-4 py-2 text-xs"><span>Km {i + 1}</span><strong>{clockText(Math.round(s))}</strong></div>)}
      </div>}
      {(run.error || run.storageError || saveError) && <p role="alert" className="mt-3 text-sm text-[#ffb298]">{run.error || (run.storageError ? "Local draft storage is unavailable. Keep this page open." : saveError)}</p>}
      <p className="my-4 text-center text-xs text-muted">Keep the tracker open for offline GPS. Saving needs a connection. Screen lock or switching apps pauses tracking.</p>
      <RunControls state={state} onStart={start} onPause={run.pause} onFinish={run.finish} onSave={() => void save()} saving={saving} />
    </div>
    {confirm && <div className="absolute inset-0 z-[700] grid place-items-center bg-black/65 p-5">
      <div role="dialog" aria-modal="true" aria-label="Discard run" className="w-full max-w-sm rounded-2xl bg-[#2b2b33] p-5">
        <h2 className="text-lg font-bold">Leave this run?</h2>
        <p className="my-3 text-sm text-[#c4c2ce]">Your run is paused. Keep it as a draft or discard it.</p>
        <div className="flex flex-col gap-2">
          <button className="min-h-11 rounded-full bg-[#ff895b] font-bold text-[#202027]" onClick={() => { setConfirm(false); returnToRuns(); }}>Keep draft and leave</button>
          <button className="min-h-11 rounded-full bg-[#202027]" onClick={() => { run.clear(); returnToRuns(); }}>Discard run</button>
          <button className="min-h-11 rounded-full" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
