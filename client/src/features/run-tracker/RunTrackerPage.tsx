import { BackButton } from "../../components/common/BackButton";
import { gpsActivityHome, returnFrom } from "../../lib/routes";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Download, LocateFixed, Layers } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { RunMap } from "./RunMap";
import { RunStats } from "./RunStats";
import { RunControls } from "./RunControls";
import { useRunTracker } from "./useRunTracker";
import { RunSavePage, clearRunDetailsDraft } from "./RunSavePage";
import { RunSummaryPage } from "./RunSummaryPage";
import { kilometreSplits } from "./gps-utils";
import type { RunActivityDetails } from "./types";
import { downloadOfflineMap, locateMapCenter, readOfflineMap, type OfflineMap } from "./offline-map";
import { enableOfflineTracker, readOfflineTrackerOwner } from "../../lib/offline-tracker";
import { gpsActivities, gpsVariant, type GpsActivityType } from "../../lib/activity-types";
import "./run-theme.css";

export function RunTrackerPage({ ownerId, activity = "RUN" }: { ownerId: string; activity?: GpsActivityType }) {
  const { api, user } = useApi();
  const navigate = useNavigate();
  const location = useLocation();
  const { name } = gpsActivities[activity];
  const label = name[0].toUpperCase() + name.slice(1);
  const fromHome = location.state?.fromRunningHome === true;
  const autoStart = useNavigationType() !== "POP" && (fromHome || location.state?.startRun === true);
  const returnToActivity = () => returnFrom(navigate, location.state?.returnTo, activity !== "RUN" || fromHome ? gpsActivityHome(activity) : "/insights/runs");
  const run = useRunTracker(ownerId, {
    plannedWorkoutId: location.state?.plannedWorkoutId, goalKm: location.state?.goalKm, planTitle: location.state?.planTitle,
    activityVariant: location.state?.activityVariant,
  }, activity);
  const variant = gpsVariant(activity, run.plan?.activityVariant);
  const { state, start } = run;
  useEffect(() => {
    if (!autoStart || state !== "ready" || variant.manualOnly) return;
    // Let React finish mounting before registering a single GPS watcher.
    const timer = window.setTimeout(start, 0);
    return () => window.clearTimeout(timer);
  }, [autoStart, state, start, variant.manualOnly]);
  const status = state === "tracking" ? (run.error ? "Searching for GPS…" : run.position ? "GPS connected" : "Waiting for GPS…")
    : state === "paused" ? `${label} paused` : state === "finished" ? "Tracking stopped" : `Ready to ${name}`;
  const [focusKey, setFocusKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [offlineGrid, setOfflineGrid] = useState(false);
  const [downloadedMap, setDownloadedMap] = useState<OfflineMap | null>(null);
  const [mapDownloading, setMapDownloading] = useState(false);
  const [mapDownloadMessage, setMapDownloadMessage] = useState("");
  const [offlineReopenEnabled, setOfflineReopenEnabled] = useState(() => readOfflineTrackerOwner() === ownerId);
  const mapDownload = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    void readOfflineMap().then(area => {
      if (active && !mapDownload.current) setDownloadedMap(area);
    });
    return () => {
      active = false;
      mapDownload.current?.abort();
    };
  }, []);
  const downloadMap = async (prepareOnly = false) => {
    if (mapDownload.current) return;
    if (!navigator.onLine) {
      setMapDownloadMessage("Connect to the internet to download a map.");
      return;
    }
    if (user?.id !== ownerId) {
      setMapDownloadMessage("Sign in while connected to prepare the tracker for offline use.");
      return;
    }
    const controller = new AbortController();
    mapDownload.current = controller;
    setMapDownloading(true);
    let mapSaved = prepareOnly;
    const timeout = window.setTimeout(() => controller.abort(), 55_000);
    try {
      if (!prepareOnly) {
        setMapDownloadMessage("Finding your location…");
        const center = await locateMapCenter();
        controller.signal.throwIfAborted();
        setMapDownloadMessage("Downloading streets and paths…");
        const area = await downloadOfflineMap(center, controller.signal);
        mapSaved = true;
        setDownloadedMap(area);
        setOfflineGrid(false);
      }
      setMapDownloadMessage("Preparing the tracker to reopen offline…");
      await enableOfflineTracker(ownerId);
      setOfflineReopenEnabled(true);
      setMapDownloadMessage("Offline map ready. You can close and reopen this tracker offline.");
    } catch (error) {
      setMapDownloadMessage(mapSaved ? "Map saved. Couldn’t prepare offline reopening. Try Enable offline reopening while connected."
        : controller.signal.aborted ? "Map download timed out. Try again."
        : error instanceof Error ? error.message : "Couldn’t download the map. Try again.");
    } finally {
      window.clearTimeout(timeout);
      mapDownload.current = null;
      setMapDownloading(false);
    }
  };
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
    if (run.state === "ready") { returnToActivity(); return; }
    if (run.state === "tracking") run.pause();
    setConfirm(true);
  };
  const detailsKey = `laurdo.${name}-details.${ownerId}.${run.trackingId}`;
  const save = async (activityDetails: RunActivityDetails) => {
    if (saving) return;
    if (user?.id !== ownerId) {
      setSaveError(`${label} kept on this device. Reconnect or sign in to save it to your account.`);
      return;
    }
    if (run.distanceKm < 0.01 || run.seconds < 1) { setSaveError("At least 10 m of valid GPS distance and 1 second are needed to save."); return; }
    setSaving(true); setSaveError("");
    try {
      await api.request(`/runs/track/${activity.toLowerCase()}`, { method: "POST", body: JSON.stringify({
        trackingId: run.trackingId, plannedWorkoutId: run.plan?.plannedWorkoutId, activityVariant: variant.id, activityDetails,
        distanceKm: run.distanceKm, durationSeconds: run.seconds,
        activeMs: run.activeMs, maxSpeedKmh: run.maxSpeedKmh,
        elapsedSeconds: run.elapsedSeconds, elevationM: run.elevationM, routePoints: run.points,
        ranAt: new Date(run.startedAt).toISOString(),
      }) }, false);
      clearRunDetailsDraft(detailsKey); run.clear();
      navigate(activity === "RUN" ? "/" : `/workouts/${activity.toLowerCase()}`, { replace: true, state: activity === "RUN" ? { savedRun: true } : undefined });
    } catch (e) {
      setSaveError(!navigator.onLine ? `${label} kept on this device. Reconnect and tap Save ${name} again.` :
        e instanceof Error ? e.message : `Could not save ${name}. Your draft is still available.`);
    }
    finally { setSaving(false); }
  };
  if (variant.manualOnly) return <section className="mx-auto grid max-w-md gap-4 p-5">
    <BackButton onClick={returnToActivity} /><p>Log indoor cycling manually.</p>
  </section>;
  if (state === "finished" && !reviewed) return <RunSummaryPage activity={activity} points={run.points}
    distanceKm={run.distanceKm} seconds={run.seconds} elevationM={run.elevationM}
    average={run.averageSpeedKmh} peak={run.maxSpeedKmh} splits={activity === "SWIMMING" ? [] : kilometreSplits(run.points)}
    onContinue={() => setReviewed(true)} onLeave={returnToActivity}
    onDiscard={() => { clearRunDetailsDraft(detailsKey); run.clear(); returnToActivity(); }} />;
  if (state === "finished") return <RunSavePage activity={name} points={run.points}
    draftKey={detailsKey} initialTitle={run.plan?.planTitle ?? (activity === "ROWING" ? "Rowing" : activity === "RUN" && variant.id === "outdoor" ? "Run" : variant.label)} saving={saving} error={saveError}
    onSave={details => void save(details)} onBack={() => setReviewed(false)} />;
  return <section className="run-theme fixed inset-0 z-50 flex flex-col" aria-label={`Live ${name} tracker`}>
    <div className="relative isolate min-h-0 flex-1 overflow-hidden">
      <RunMap points={run.points} position={run.position} focusKey={focusKey} plain={offlineGrid} downloadedMap={downloadedMap} />
      <BackButton onClick={leave} disabled={saving} className="absolute top-[max(24px,env(safe-area-inset-top))] left-4 z-[1000]" />
      {state === "tracking" && <div className="pointer-events-none absolute top-[max(44px,env(safe-area-inset-top))] left-1/2 z-[1000] -translate-x-1/2 text-center text-white [text-shadow:0_1px_4px_#000,0_0_8px_#000]">
        <p className="text-[11px] uppercase tracking-wider">Speed km/h</p>
        <p className="text-[44px] leading-tight font-bold tabular-nums">{run.speedKmh?.toFixed(1) ?? "—"}</p>
        {!run.position && <p className="run-muted text-xs">{status}</p>}
      </div>}
      <button onClick={() => setFocusKey(k => k + 1)} disabled={!run.position} aria-label="Recenter map" className="run-map-control absolute right-4 bottom-8 z-[1000]">
        <LocateFixed size={20} />
      </button>
      <button onClick={() => setOfflineGrid(value => !value)} aria-label={offlineGrid ? "Show street map" : "Show offline grid"} aria-pressed={offlineGrid}
        className="run-map-control absolute right-4 bottom-24 z-[1000]">
        <Layers size={19} />
      </button>
      {state === "ready" && <p className="absolute bottom-8 left-4 z-[900] max-w-[65%] bg-canvas p-2 text-xs">Keep this screen open. Locking your phone or switching apps pauses tracking.</p>}
    </div>
    <div className="relative z-10 max-h-[65dvh] w-full overflow-y-auto border-t border-line bg-canvas">
      {state === "paused" && <div className="bg-ink py-2 text-center text-base font-semibold text-on-bright" role="status">Stopped</div>}
      <div className="mx-auto w-full max-w-[480px] px-5 pt-4 pb-[max(24px,env(safe-area-inset-bottom))]">
      <RunStats activity={activity} heading={run.plan?.planTitle ?? variant.label} seconds={run.seconds} distanceKm={run.distanceKm} status={status} />
      {run.plan?.goalKm && run.plan.goalKm > 0 ? <div className="run-muted mt-3 text-sm">
        <div className="mb-1 flex justify-between"><span>Distance goal</span><span>{run.distanceKm.toFixed(2)} / {run.plan.goalKm} km</span></div>
        <div role="progressbar" aria-label="Distance goal" aria-valuenow={Math.min(run.distanceKm, run.plan.goalKm)} aria-valuemax={run.plan.goalKm} className="h-1.5 bg-line"><div className="h-full bg-action" style={{ width: Math.min(100, run.distanceKm / run.plan.goalKm * 100) + "%" }} /></div>
      </div> : null}
      {(run.error || run.storageError || saveError) && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{run.error || (run.storageError ? "Local draft storage is unavailable. Keep this page open." : saveError)}</p>}
      <div className="mt-4"><RunControls activity={name} state={state} onStart={start} onPause={run.pause} onFinish={run.finish} onSave={() => {}} saving={saving} /></div>
      <div className="mt-2 text-center">
        <button type="button" disabled={mapDownloading} onClick={() => void downloadMap()}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold disabled:opacity-60">
          <Download size={16} aria-hidden="true" />
          {mapDownloading ? "Downloading map…" : downloadedMap ? "Replace offline map" : "Download map"}
        </button>
        {downloadedMap && !offlineReopenEnabled && !mapDownloading && <button type="button"
          className="mx-auto block min-h-11 text-sm underline" onClick={() => void downloadMap(true)}>
          Enable offline reopening
        </button>}
        <p role="status" className="run-muted text-xs">
          {mapDownloadMessage || (downloadedMap ? "Offline map saved on this device." : "Save streets and paths within about 2 km of you.")}
        </p>
      </div>
      </div>
    </div>
    {showIntro && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1200] grid place-items-center bg-canvas text-ink">
      <span className="text-3xl leading-none font-semibold tracking-widest">{activity}<br /><span className="text-accent">/ON</span></span>
    </div>}
    {confirm && <div className="absolute inset-0 z-[700] grid place-items-center bg-black/65 p-5">
      <div role="dialog" aria-modal="true" aria-label={`Discard ${name}`} className="w-full max-w-sm border border-line bg-canvas p-5">
        <h2 className="text-lg font-bold">Leave this {name}?</h2>
        <p className="run-muted my-3 text-sm">Your {name} is paused. Keep it as a draft or discard it.</p>
        <div className="flex flex-col gap-2">
          <button className="run-primary min-h-11 font-bold" onClick={() => { setConfirm(false); returnToActivity(); }}>Keep draft and leave</button>
          <button className="run-secondary min-h-11" onClick={() => { run.clear(); returnToActivity(); }}>Discard {name}</button>
          <button className="min-h-11" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div>
    </div>}
  </section>;
}
