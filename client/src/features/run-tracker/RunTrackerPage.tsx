import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { ArrowLeft, LocateFixed, Layers, SlidersHorizontal } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { RunMap } from "./RunMap";
import { RunStats } from "./RunStats";
import { RunControls } from "./RunControls";
import { useRunTracker } from "./useRunTracker";
import { RunSavePage, clearRunDetailsDraft } from "./RunSavePage";
import type { RunActivityDetails } from "./types";
import "./run-theme.css";

export function RunTrackerPage() {
  const { api, user } = useApi();
  const navigate = useNavigate();
  const location = useLocation();
  const fromHome = location.state?.fromRunningHome === true;
  const autoStart = useNavigationType() === "PUSH" && (fromHome || location.state?.startRun === true);
  const returnToRuns = () => fromHome ? navigate(-1) : navigate("/insights/runs", { replace: true });
  const run = useRunTracker(user?.id ?? "anonymous", {
    plannedWorkoutId: location.state?.plannedWorkoutId, goalKm: location.state?.goalKm, planTitle: location.state?.planTitle,
  });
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
  const [settings, setSettings] = useState(false);
  const [plain, setPlain] = useState(false);
  const [tilted, setTilted] = useState(false);
  const introShown = useRef(false);
  const [showIntro, setShowIntro] = useState(false);
  useEffect(() => {
    if (state === "tracking" && !introShown.current) {
      introShown.current = true;
      setShowIntro(true);
    }
  }, [state]);
  useEffect(() => {
    if (!showIntro) return;
    const timer = window.setTimeout(() => setShowIntro(false), 650);
    return () => window.clearTimeout(timer);
  }, [showIntro]);
  const leave = () => {
    if (run.state === "ready") { returnToRuns(); return; }
    if (run.state === "tracking") run.pause();
    setConfirm(true);
  };
  const detailsKey = `laurdo.run-details.${user?.id ?? "anonymous"}.${run.trackingId}`;
  const save = async (activityDetails: RunActivityDetails) => {
    if (saving) return;
    if (run.distanceKm < 0.01 || run.seconds < 1) { setSaveError("At least 10 m of valid GPS distance and 1 second are needed to save."); return; }
    setSaving(true); setSaveError("");
    try {
      await api.request("/runs", { method: "POST", body: JSON.stringify({
        trackingId: run.trackingId, plannedWorkoutId: run.plan?.plannedWorkoutId, activityDetails,
        distanceKm: run.distanceKm, durationSeconds: run.seconds,
        activeMs: run.activeMs, maxSpeedKmh: run.maxSpeedKmh,
        elapsedSeconds: run.elapsedSeconds, elevationM: run.elevationM, routePoints: run.points,
        ranAt: new Date(run.startedAt).toISOString(),
      }) }, false);
      clearRunDetailsDraft(detailsKey); run.clear(); returnToRuns();
    } catch (e) {
      setSaveError(!navigator.onLine ? "Run kept on this device. Reconnect and tap Save run again." :
        e instanceof Error ? e.message : "Could not save run. Your draft is still available.");
    }
    finally { setSaving(false); }
  };
  if (state === "finished") return <RunSavePage points={run.points} elevationM={run.elevationM}
    averageSpeedKmh={run.averageSpeedKmh} maxSpeedKmh={run.maxSpeedKmh} distanceKm={run.distanceKm} seconds={run.seconds}
    draftKey={detailsKey} initialTitle={run.plan?.planTitle} saving={saving} error={saveError}
    onSave={details => void save(details)} onLeave={returnToRuns}
    onDiscard={() => { clearRunDetailsDraft(detailsKey); run.clear(); returnToRuns(); }} />;
  return <section className="run-theme fixed inset-0 z-50 flex flex-col" aria-label="Live run tracker">
    <div className="relative isolate min-h-0 flex-1 overflow-hidden">
      <div className={"absolute inset-0 " + (tilted ? "run-map-perspective" : "")}>
        <RunMap points={run.points} position={run.position} focusKey={focusKey} plain={plain} />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex justify-between px-4 pt-[max(24px,env(safe-area-inset-top))]">
        <button onClick={leave} disabled={saving} className="run-map-control pointer-events-auto" aria-label="Back"><ArrowLeft size={17} /></button>
        <div className="pointer-events-auto grid gap-3">
          <button onClick={() => setSettings(v => !v)} aria-label="Run settings" aria-expanded={settings} className="run-map-control"><SlidersHorizontal size={19} /></button>
          <button onClick={() => { setTilted(false); setFocusKey(k => k + 1); }} className="run-map-control" aria-label="Reset map to north">N</button>
        </div>
      </div>
      <div className="absolute right-4 bottom-8 z-[1000] grid gap-3">
        <button onClick={() => setPlain(v => !v)} aria-label={plain ? "Show street map" : "Show offline grid"} title={plain ? "Street map" : "Offline grid"} aria-pressed={plain} className="run-map-control"><Layers size={19} /></button>
        <button onClick={() => setTilted(v => !v)} aria-label="Toggle perspective view" aria-pressed={tilted} className="run-map-control">{tilted ? "2D" : "3D"}</button>
        <button onClick={() => setFocusKey(k => k + 1)} disabled={!run.position} aria-label="Recenter map" className="run-map-control"><LocateFixed size={20} /></button>
      </div>
      {settings && <aside className="absolute top-[max(84px,calc(env(safe-area-inset-top)+60px))] right-4 left-4 z-[1001] max-w-xs border border-[#555] bg-[#131414] p-4 text-sm">
        <h2 className="font-semibold">Run details</h2>
        <p className="mt-2">Current speed · {run.speedKmh == null ? "—" : run.speedKmh.toFixed(1)} km/h</p>
        <p className="run-muted mt-1">{status}</p>
        <p className="run-muted mt-3 text-xs">Street maps need internet. GPS can record offline using the grid. Keep this page open because screen lock or switching apps may pause web tracking.</p>
      </aside>}
    </div>
    <div className="relative z-10 max-h-[65dvh] w-full overflow-y-auto border-t border-[#3c3c3c] bg-[#131414]">
      {state === "paused" && <div className="bg-[#fafafa] py-2 text-center text-base font-semibold text-[#131414]" role="status">Stopped</div>}
      <div className="mx-auto w-full max-w-[480px] px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <RunStats seconds={run.seconds} distanceKm={run.distanceKm} elevationM={run.elevationM} speedKmh={run.speedKmh} averageSpeedKmh={run.averageSpeedKmh} maxSpeedKmh={run.maxSpeedKmh} finished={false} status={status} />
      {run.plan?.goalKm && run.plan.goalKm > 0 ? <div className="run-muted mt-3 text-sm">
        <div className="mb-1 flex justify-between"><span>Distance goal</span><span>{run.distanceKm.toFixed(2)} / {run.plan.goalKm} km</span></div>
        <div role="progressbar" aria-label="Distance goal" aria-valuenow={Math.min(run.distanceKm, run.plan.goalKm)} aria-valuemax={run.plan.goalKm} className="h-1.5 bg-[#3c3c3c]"><div className="h-full bg-[#ff7949]" style={{ width: Math.min(100, run.distanceKm / run.plan.goalKm * 100) + "%" }} /></div>
      </div> : null}
      {(run.error || run.storageError || saveError) && <p role="alert" className="mt-3 text-sm text-[#ff9470]">{run.error || (run.storageError ? "Local draft storage is unavailable. Keep this page open." : saveError)}</p>}
      <div className="mt-6"><RunControls state={state} onStart={start} onPause={run.pause} onFinish={run.finish} onSave={() => {}} saving={saving} /></div>
      </div>
    </div>
    {showIntro && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1200] grid place-items-center bg-black">
      <span className="text-center text-3xl leading-none font-semibold tracking-widest">RUN<br />/ON</span>
    </div>}
    {confirm && <div className="absolute inset-0 z-[700] grid place-items-center bg-black/65 p-5">
      <div role="dialog" aria-modal="true" aria-label="Discard run" className="w-full max-w-sm bg-[#101010] p-5">
        <h2 className="text-lg font-bold">Leave this run?</h2>
        <p className="run-muted my-3 text-sm">Your run is paused. Keep it as a draft or discard it.</p>
        <div className="flex flex-col gap-2">
          <button className="run-primary min-h-11 font-bold" onClick={() => { setConfirm(false); returnToRuns(); }}>Keep draft and leave</button>
          <button className="run-secondary min-h-11" onClick={() => { run.clear(); returnToRuns(); }}>Discard run</button>
          <button className="min-h-11" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
