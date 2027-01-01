import { createRequestId } from "../../lib/uuid";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { averageSpeedKmh, classifyPoint, currentSpeedKmh, haversineMeters, peakSpeedKmh, routeStats, type SpeedSample } from "./gps-utils";
import { gpsActivities, type GpsActivityType } from "../../lib/activity-types";
import type { RoutePoint, RunDraft, TrackerPlan, TrackerState } from "./types";

function readDraft(key: string): RunDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? "null") as RunDraft | null;
    if (!d || !Array.isArray(d.points) || !Number.isFinite(d.activeMs) || d.activeMs < 0 ||
      !Number.isFinite(d.startedAt) || typeof d.trackingId !== "string" ||
      !Number.isInteger(d.segment) || !["paused", "finished"].includes(d.state) ||
      d.points.length > 10000 || !d.points.every(p => Number.isInteger(p.segment) && classifyPoint(undefined, p) === "accept")) return null;
    return d;
  } catch { return null; }
}

export function useRunTracker(userId: string, plan?: TrackerPlan, activity: GpsActivityType = "RUN") {
  const { name, maxMetersPerSecond } = gpsActivities[activity];
  const key = `laurdo.${name}-draft.${userId}`;
  const [initial] = useState(() => readDraft(key));
  const planRef = useRef(initial ? {
    plannedWorkoutId: initial.plannedWorkoutId, goalKm: initial.goalKm, planTitle: initial.planTitle,
    activityVariant: initial.activityVariant,
  } : plan);
  const [state, setState] = useState<TrackerState>(initial?.state ?? "ready");
  const stateRef = useRef(state);
  const [points, setPoints] = useState<RoutePoint[]>(initial?.points ?? []);
  const pointsRef = useRef(points);
  const [position, setPosition] = useState<RoutePoint | null>(null);
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const maxSpeedKmh = useRef(peakSpeedKmh(null, initial?.maxSpeedKmh ?? null, maxMetersPerSecond));
  const speedSamples = useRef<SpeedSample[]>([]);
  const lastSpeedFix = useRef(0);
  const [seconds, setSeconds] = useState(Math.floor((initial?.activeMs ?? 0) / 1000));
  const activeMs = useRef(initial?.activeMs ?? 0);
  const activeSince = useRef<number | null>(null);
  const startedAt = useRef(initial?.startedAt ?? 0);
  const endedAt = useRef(initial?.endedAt ?? 0);
  const trackingId = useRef(initial?.trackingId ?? "");
  const segment = useRef(initial?.segment ?? 0);
  const previous = useRef<RoutePoint | undefined>(undefined);
  const watch = useRef<number | null>(null);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const changeState = useCallback((next: TrackerState) => { stateRef.current = next; setState(next); }, []);
  const elapsed = useCallback(() => activeMs.current + (activeSince.current == null ? 0 : Date.now() - activeSince.current), []);
  const stopWatch = useCallback(() => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  }, []);
  const persist = useCallback(() => {
    if (stateRef.current === "ready") return;
    try {
      const draft: RunDraft = { ...planRef.current, maxSpeedKmh: maxSpeedKmh.current, trackingId: trackingId.current, startedAt: startedAt.current,
        endedAt: endedAt.current || undefined, activeMs: elapsed(), points: pointsRef.current, segment: segment.current,
        state: stateRef.current === "finished" ? "finished" : "paused" };
      localStorage.setItem(key, JSON.stringify(draft)); setStorageError(false);
    } catch { setStorageError(true); }
  }, [key, elapsed]);
  const pause = useCallback(() => {
    if (stateRef.current !== "tracking") return;
    activeMs.current = elapsed(); activeSince.current = null;
    stopWatch(); previous.current = undefined;
    speedSamples.current = []; lastSpeedFix.current = 0; setSpeedKmh(null);
    setSeconds(Math.floor(activeMs.current / 1000)); changeState("paused"); persist();
  }, [elapsed, stopWatch, changeState, persist]);
  const start = useCallback(() => {
    if (stateRef.current !== "ready" && stateRef.current !== "paused") return;
    if (!window.isSecureContext || !navigator.geolocation) {
      setError("Location requires HTTPS or localhost and a browser with GPS support."); return;
    }
    setError("");
    if (stateRef.current === "ready") {
      startedAt.current = Date.now(); endedAt.current = 0; trackingId.current = createRequestId();
      activeMs.current = 0; segment.current = 0;
    } else segment.current += 1;
    previous.current = undefined;
    activeSince.current = Date.now(); changeState("tracking");
    watch.current = navigator.geolocation.watchPosition(fix => {
      if (stateRef.current !== "tracking") return;
      const p: RoutePoint = { latitude: fix.coords.latitude, longitude: fix.coords.longitude,
        accuracy: fix.coords.accuracy, altitude: fix.coords.altitude, timestamp: Math.round(fix.timestamp), segment: segment.current };
      const lastRecorded = pointsRef.current.at(-1);
      if (lastRecorded && p.timestamp <= lastRecorded.timestamp) return;
      const speedAnchor = speedSamples.current.at(-1);
      const speedDelta = speedAnchor ? (p.timestamp - speedAnchor.timestamp) / 1000 : 0;
      const plausibleSpeedFix = !speedAnchor || speedDelta > 6 ||
        (speedDelta > 0 && haversineMeters(speedAnchor, p) / speedDelta <= maxMetersPerSecond);
      if (plausibleSpeedFix && classifyPoint(undefined, p) === "accept" &&
          (!speedSamples.current.length || p.timestamp > speedSamples.current[speedSamples.current.length - 1].timestamp)) {
        const sample: SpeedSample = { ...p, speed: fix.coords.speed };
        speedSamples.current = [...speedSamples.current.filter(s => p.timestamp - s.timestamp <= 6000), sample];
        lastSpeedFix.current = Date.now();
        const speed = currentSpeedKmh(speedSamples.current, maxMetersPerSecond);
        maxSpeedKmh.current = peakSpeedKmh(maxSpeedKmh.current, speed, maxMetersPerSecond);
        if (speed != null) p.speedKmh = speed;
        setSpeedKmh(speed);
      }
      const decision = classifyPoint(previous.current, p, maxMetersPerSecond);
      if (decision === "reject") {
        if (previous.current && classifyPoint(undefined, p) === "accept" && haversineMeters(previous.current, p) < 3) {
          setError("");
        } else setError("Waiting for a more accurate GPS signal.");
        return;
      }
      if (pointsRef.current.length >= 10000) { setError(`Route limit reached. Finish and save this ${name}.`); pause(); return; }
      if (decision === "new-segment") { segment.current += 1; p.segment = segment.current; }
      previous.current = p; setPosition(p); setError("");
      pointsRef.current = [...pointsRef.current, p]; setPoints(pointsRef.current);
      persist();
    }, err => {
      if (stateRef.current !== "tracking") return;
      setError(err.code === 1 ? `Location permission was denied. Enable it in your browser to track a ${name}.` : "GPS signal unavailable. Move to an open area and try again.");
      if (err.code === 1) pause();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
    persist();
  }, [name, maxMetersPerSecond, changeState, persist, pause]);
  const finish = useCallback(() => {
    if (stateRef.current !== "tracking" && stateRef.current !== "paused") return;
    if (stateRef.current === "tracking") pause();
    endedAt.current = Date.now(); changeState("finished"); persist();
  }, [pause, changeState, persist]);
  const clear = useCallback(() => {
    stopWatch(); activeSince.current = null; activeMs.current = 0; previous.current = undefined;
    pointsRef.current = []; setPoints([]); setPosition(null); setSeconds(0); setError("");
    speedSamples.current = []; lastSpeedFix.current = 0; setSpeedKmh(null);
    maxSpeedKmh.current = null;
    changeState("ready");
    try { localStorage.removeItem(key); } catch { setStorageError(true); }
  }, [key, stopWatch, changeState]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (stateRef.current === "tracking") {
        setSeconds(Math.floor(elapsed() / 1000));
        if (lastSpeedFix.current && Date.now() - lastSpeedFix.current > 10000) {
          speedSamples.current = []; lastSpeedFix.current = 0; setSpeedKmh(null);
        }
        if (Math.floor(elapsed() / 1000) % 10 === 0) persist();
      }
    }, 1000);
    const visibility = () => { if (document.hidden && stateRef.current === "tracking") pause(); };
    const unload = () => persist();
    document.addEventListener("visibilitychange", visibility); window.addEventListener("pagehide", unload);
    return () => { clearInterval(timer); persist(); stopWatch(); document.removeEventListener("visibilitychange", visibility); window.removeEventListener("pagehide", unload); };
  }, [elapsed, persist, pause, stopWatch]);
  const stats = useMemo(() => routeStats(points), [points]);
  return { state, points, plan: planRef.current, position: position ?? points.at(-1) ?? null, seconds, speedKmh, error, storageError,
    averageSpeedKmh: state === "finished" ? averageSpeedKmh(stats.distanceKm, activeMs.current) : null,
    activeMs: activeMs.current, maxSpeedKmh: maxSpeedKmh.current,
    ...stats, start, pause, finish, clear, trackingId: trackingId.current, startedAt: startedAt.current,
    elapsedSeconds: Math.max(seconds, Math.floor(((endedAt.current || Date.now()) - startedAt.current) / 1000)) };
}
