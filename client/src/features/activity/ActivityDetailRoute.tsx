import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useApi } from "../../lib/api-context";
import { activityDetailPath } from "../../lib/activity-route";
import { returnFrom, safeReturnPath, trainingPath } from "../../lib/routes";
import { activityShareText } from "../dashboard/activity-summary";
import { ActivityDetailsPage } from "../dashboard/ActivityDetailsPage";
import type { TrainingEntry } from "../dashboard/TrainingTracker";
import type { Workout } from "../workouts/WorkoutsPage";
import { ShareActivityDialog } from "../sharing/ShareActivity";
import { LogEditor } from "./LogEditor";

type Run = { source?: string; id: string; ranAt: string; distanceKm: number; durationSeconds: number; hasRoute?: boolean };

export const ActivityDetailRoute = () => {
  const { kind, id } = useParams();
  const { api, user } = useApi();
  const location = useLocation();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [entry, setEntry] = useState<TrainingEntry | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const origin = location.state?.returnTo;
  const fallback = safeReturnPath(location.state?.fallback);
  const returnTo = safeReturnPath(origin, fallback);
  const edit = search.get("edit") === "1";
  const valid = (kind === "workout" || kind === "run") && Boolean(id);

  useEffect(() => {
    let active = true;
    setEntry(null);
    setError("");
    if (!valid || !id || edit) return;
    const load = async () => {
      try {
        let result: TrainingEntry;
        if (kind === "workout") {
          const { data: workout } = await api.request<{ data: Workout }>(`/workouts/${encodeURIComponent(id)}`);
          if (!active) return;
          if (workout.status === "PENDING") {
            navigate(`${trainingPath(workout.activityType ?? "gym", "scheduled")}?reviewSession=${encodeURIComponent(id)}`, { replace: true, state: { actionFrom: origin } });
            return;
          }
          if (workout.status !== "COMPLETED") throw new Error("This activity is no longer available.");
          const exercises = workout.workoutExercises.map(item => ({
            ...item,
            setEntries: item.setEntries?.length ? item.setEntries : Array.from({ length: item.sets }, () => ({
              reps: item.reps, weight: item.weight, isBodyweight: item.isBodyweight,
            })),
          }));
          result = {
            recordKind: "workout", id: workout.id, title: workout.title,
            date: workout.scheduledAt, kind: workout.activityType === "RUN" ? "run" : "workout",
            activityType: workout.activityType, activityVariant: workout.activityVariant, distanceKm: Number(workout.distanceKm ?? 0),
            durationSeconds: workout.durationSeconds ?? undefined, hasRoute: workout.hasRoute,
            estimatedCalories: workout.estimatedCalories, maxSpeedKmh: workout.maxSpeedKmh, elevationM: workout.elevationM,
            comments: workout.comments, exercises, exerciseCount: exercises.length,
            sets: exercises.reduce((sum, exercise) => sum + exercise.sets, 0),
          };
        } else {
          const { data } = await api.request<{ data: { runSummary: { entries: Run[] } } }>("/reports/progress");
          const run = data.runSummary.entries.find(item => item.id === id && item.source !== "WORKOUT");
          if (!run) throw new Error("Run no longer available.");
          result = { recordKind: "run", kind: "run", id: run.id, title: "Run", date: run.ranAt,
            distanceKm: Number(run.distanceKm), durationSeconds: run.durationSeconds, hasRoute: run.hasRoute, sets: 0 };
        }
        if (active) setEntry(result);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load activity.");
      }
    };
    void load();
    return () => { active = false; };
  }, [api, id, kind, valid, revision, edit, navigate, origin]);

  const close = () => returnFrom(navigate, origin, fallback);
  if (!valid || !id || (kind !== "run" && kind !== "workout")) {
    return <div role="alert">Activity not found. <Link to="/workouts">Completed training</Link></div>;
  }
  const details = activityDetailPath(kind, id);
  if (edit) {
    const fromDetails = location.state?.fromDetails === true;
    const cancel = () => fromDetails ? returnFrom(navigate, details, details) : close();
    return <LogEditor key={details} entry={{ id, kind }} onClose={cancel}
      onSaved={workout => {
        if (workout?.status === "CANCELLED") { navigate(returnTo, { replace: true }); return; }
        if (fromDetails) cancel();
        else navigate(details, { replace: true, state: { returnTo: origin } });
      }} />;
  }
  if (error) return <div role="alert"><p>{error}</p><button onClick={() => setRevision(n => n + 1)}>Retry</button> · <button onClick={close}>Back</button></div>;
  if (!entry || entry.id !== id || entry.recordKind !== kind) return <p role="status">Loading activity…</p>;
  if (search.get("share") === "1") {
    return <ShareActivityDialog activity={entry} text={location.state?.shareText ?? activityShareText(entry, user?.name)}
      close={() => returnFrom(navigate, origin, details)} />;
  }
  return <ActivityDetailsPage entry={entry} onClose={close}
    onHome={() => returnTo === "/" && origin ? close() : navigate("/", { replace: true })}
    onEdit={() => navigate(activityDetailPath(kind, id, true), { state: { returnTo: origin, fromDetails: true } })}
    shareText={activityShareText(entry, user?.name)} />;
};
