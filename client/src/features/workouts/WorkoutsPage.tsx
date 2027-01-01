import { BackButton } from "../../components/common/BackButton";
import { Link } from "react-router-dom";
import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { notify } from "../../lib/notifications";
import { useDataRevision } from "../../lib/data-sync";
import { activityTypes, activityLabel, type ActivityType } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { SortControl } from "../../components/common/SortControl";
import { ShareActivity } from "../sharing/ShareActivity";
import { activityDetailPath, useOpenActivity } from "../../lib/activity-route";
import { gpsActivityHome, gpsActivityTracker, isGpsActivity, pathOf, returnFrom, trainingPath } from "../../lib/routes";
import { useExercisePickerRoute, usePanelParam } from "../../lib/use-panel-param";
import { scheduledSession } from "./programs/program-day";
import { WorkoutDiscover, resolveQuickStartExercises, type QuickWorkoutSplit } from "./WorkoutDiscover";
import { WorkoutPrograms } from "./programs/WorkoutPrograms";
import { SavedWorkouts, type WorkoutTemplate } from "./routines/SavedWorkouts";
import { RoutineRoute } from "./routines/RoutineRoute";
import { WorkoutCard } from "./WorkoutCard";
import { ExerciseGif } from "../exercises/ExerciseGif";
import { ExerciseRow } from "../exercises/ExerciseRow";
import { ActivityIntro } from "./ActivityIntro";
import { ProfileButton } from "../auth/ProfileButton";
import { useLanguage } from "../../lib/language";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, CalendarDays, CalendarPlus, Bookmark, Layers3, Check, Pencil, Play, Plus, Search, SlidersHorizontal, Trash2, ChevronLeft, ChevronRight, MoreHorizontal, Utensils, Scale } from "lucide-react";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { localDateKey } from "../../lib/dates";
import { WorkoutForm, type ExerciseOption, type WorkoutInput, type WorkoutSetInput } from "./WorkoutForm";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

export type Workout = { id: string; title: string; scheduledAt: string; status: string; wasScheduled?: boolean; hasRoute?: boolean; comments?: string | null; activityType?: ActivityType; distanceKm?: number | null; durationSeconds?: number | null; workoutExercises: { id: string; exerciseId: string | null; exerciseName: string; isCompleted?: boolean; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight: number | string | null; isBodyweight?: boolean; setEntries?: WorkoutSetInput[] | null; restSeconds?: number | null; notes?: string | null }[] };
const workoutSetCount = (workout: Workout) => workout.workoutExercises.reduce((total, item) => total + (item.setEntries?.length || item.sets), 0);
type WorkoutFlowHistory = { kind: "new" | "quick" | "schedule"; draftId?: string; quickStartSplit?: QuickWorkoutSplit | WorkoutTemplate; scheduledWorkout?: Workout; exercisePicker?: boolean };
type SessionAction = "edit" | "routine" | "schedule" | "complete";

// Phones often open the local app over HTTP, where crypto.randomUUID is unavailable.
// Draft IDs only distinguish local workout sessions; they are not security tokens.
const createWorkoutDraftId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

const activityChoiceDetails: Record<ActivityType, { title: string; subtitle: string }> = {
  GYM: { title: "Workout", subtitle: "Strength" },
  RUN: { title: "Run", subtitle: "Running" },
  CYCLING: { title: "Cycling", subtitle: "Ride" },
  WALK: { title: "Walk", subtitle: "Walking" },
  SWIMMING: { title: "Swim", subtitle: "Swimming" },
  HIKING: { title: "Hiking", subtitle: "Explore" },
  ROWING: { title: "Rowing", subtitle: "Row" },
  YOGA: { title: "Yoga", subtitle: "Stretch" },
  OTHER: { title: "Other", subtitle: "More activities" },
};

export const WorkoutsPage = () => {
  const { api, user } = useApi();
  const { t } = useLanguage();
  const dataRevision = useDataRevision();
  const requestId = useRef(0);
  const previousWorkflow = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const openActivity = useOpenActivity();
  const program = usePanelParam("program");
  const picker = useExercisePickerRoute();
  const { sport: sportPath, view: viewPath, activity } = useParams();
  const logRoute = location.pathname === "/log" || Boolean(activity);
  const locationState = location.state as {
    workoutFlow?: WorkoutFlowHistory; fromLog?: boolean; returnTo?: string;
    sessionReturnTo?: string; actionFrom?: string;
  } | null;
  const [routeSearch, setRouteSearch] = useSearchParams();
  const flowKind = routeSearch.get("flow");
  const workoutFlow = useMemo<WorkoutFlowHistory | undefined>(() => {
    if (locationState?.workoutFlow?.kind === flowKind) return locationState.workoutFlow;
    if (flowKind === "new" && viewPath === "discover") return { kind: "new" };
  }, [locationState?.workoutFlow, flowKind, viewPath]);
  const workoutDraftKey = user && workoutFlow && !workoutFlow.scheduledWorkout
    ? `laurdo:workout-draft:${user.id}:${location.pathname}:${workoutFlow.draftId ?? `${workoutFlow.kind}:${workoutFlow.quickStartSplit?.id ?? "new"}`}`
    : undefined;
  const clearWorkoutDraft = () => {
    if (!workoutDraftKey) return;
    try {
      window.sessionStorage.removeItem(workoutDraftKey);
      window.sessionStorage.removeItem(`${workoutDraftKey}:selection`);
    } catch { /* Storage is optional. */ }
  };
  const fromLogFlow = logRoute || Boolean(locationState?.fromLog);
  const routineId = routeSearch.get("routine");
  const create = routeSearch.get("create");
  const openPanel = (fields: Record<string, string>) => {
    const next = new URLSearchParams(location.search);
    for (const [key, value] of Object.entries(fields)) next.set(key, value);
    navigate({ search: next.toString() }, { state: { ...locationState, actionFrom: pathOf(location) } });
  };
  const closePanel = () => {
    const next = new URLSearchParams(location.search);
    for (const key of ["sessionAction", "sessionId", "reviewSession", "routine", "create", "picker"]) next.delete(key);
    returnFrom(navigate, locationState?.actionFrom, location.pathname + (next.size ? `?${next}` : ""));
  };
  const sessionAction = routeSearch.get("sessionAction");
  const sessionId = routeSearch.get("sessionId");
  const reviewSession = routeSearch.get("reviewSession");
  const activeSessionAction = useRef("");
  const openSessionAction = (workout: Workout, action: SessionAction) => {
    if (action === "edit" && workout.status === "COMPLETED" && workout.workoutExercises.every(item => item.exerciseId)) {
      openActivity("workout", workout.id, true);
      return;
    }
    openPanel({ sessionAction: action, sessionId: workout.id });
  };
  const sportId = sportPath?.toUpperCase();
  const sport = sportId && activityTypes.some(item => item.id === sportId) ? sportId : "all";
  const view = ["scheduled", "saved", "programs"].includes(viewPath ?? "") ? viewPath! : "completed";
  const discoverView = viewPath === "discover";
  const programId = program.value || undefined;
  const programView = view === "programs";
  const logPrograms = programView && Boolean(locationState?.fromLog);
  const logScheduledView = view === "scheduled" && Boolean(locationState?.fromLog);
  const programDetail = programView && Boolean(programId);
  const savedView = view === "saved";
  const status = view === "scheduled" ? "PENDING" : "COMPLETED";
  const goToView = (nextSport: string, nextView: string) => {
    const path = trainingPath(nextSport, nextView);
    if (path !== location.pathname) navigate(path);
  };
  const sort = routeSearch.get("sort") ?? "newest";
  const search = routeSearch.get("q") ?? "";
  const dateFrom = routeSearch.get("from") ?? "";
  const dateTo = routeSearch.get("to") ?? "";
  const filter = (values: Record<string, string>) => {
    const next = new URLSearchParams(routeSearch);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete("page");
    setRouteSearch(next, { replace: true, state: location.state });
  };
  const setSearch = (q: string) => filter({ q });
  const setSort = (value: string) => filter({ sort: value === "newest" ? "" : value });
  const dateFilterRef = useRef<HTMLDetailsElement>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const hasDateFilter = Boolean(dateFrom || dateTo);
  const today = new Date();
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  const datePresets = [
    { id: "week", label: "This week", from: localDateKey(weekStart), to: localDateKey(weekEnd) },
    { id: "month", label: "This month", from: localDateKey(new Date(today.getFullYear(), today.getMonth(), 1)), to: localDateKey(new Date(today.getFullYear(), today.getMonth() + 1, 0)) },
  ];
  const activeDatePreset = datePresets.find(preset => preset.from === dateFrom && preset.to === dateTo);
  const sortOptions = [{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Earliest first" }, { id: "title", label: "Name A–Z" }, { id: "duration", label: "Longest duration" }, ...(sport === "GYM" ? [{ id: "sets", label: "Most sets" }] : [])];
  const [showAllMissed, setShowAllMissed] = useState(false);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [loadedWorkoutStatus, setLoadedWorkoutStatus] = useState<typeof status | null>(null);
  const [exercises, setExercises] = useState<ExerciseOption[]>([]);
  const [open, setOpen] = useState(false);
  const [quickLog, setQuickLog] = useState(false);
  const [choosingActivity, setChoosingActivity] = useState(false);
  const [activityQuery, setActivityQuery] = useState("");
  const [showMoreActivities, setShowMoreActivities] = useState(false);
  const [introActivity, setIntroActivity] = useState<ActivityType | null>(null);
  const introAction = useRef<(() => void) | null>(null);
  const playWorkoutIntro = (action: () => void) => {
    introAction.current = action;
    setIntroActivity("GYM");
  };
  const [selectedLogActivity, setSelectedLogActivity] = useState<ActivityType | null>(null);
  const [quickStartSplit, setQuickStartSplit] = useState<QuickWorkoutSplit | WorkoutTemplate | null>(null);
  const [reusing, setReusing] = useState<Workout | null>(null);
  const [editing, setEditing] = useState<Workout | null>(null);
  const [startingScheduledWorkout, setStartingScheduledWorkout] = useState(false);
  const [workoutToDelete, setWorkoutToDelete] = useState<Workout | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [routineSource, setRoutineSource] = useState<Workout | null>(null);
  const [routineName, setRoutineName] = useState("");
  const [routineError, setRoutineError] = useState<string | null>(null);
  const beginSaveRoutine = (workout: Workout) => { setSelected(null); setRoutineName(workout.title); setRoutineSource(workout); setRoutineError(null); };
  const [selected, setSelectedWorkout] = useState<Workout | null>(null);
  const [showWorkoutSaved, setShowWorkoutSaved] = useState(false);
  const setSelected = (workout: Workout | null, justFinished = Boolean((workout?.status === "COMPLETED" || workout?.status === "PENDING") && (!workout.activityType || workout.activityType === "GYM"))) => {
    setSelectedWorkout(workout);
    setShowWorkoutSaved(justFinished);
  };
  const closeWorkoutReview = () => {
    setSelected(null);
    if (reviewSession) closePanel();
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const isMobile = () => window.matchMedia("(max-width: 767px)").matches;
  useEffect(() => {
    setMobileFiltersOpen(false);
    setShowAllUpcoming(false);
    setShowAllMissed(false);
    if (dateFilterRef.current) dateFilterRef.current.open = false;
  }, [location.pathname]);
  useEffect(() => {
    if (!logRoute && create !== "schedule" && create !== "log") return;
    setError(null);
    setChoosingActivity(logRoute && !activity);
    setSelectedLogActivity(activity ? activity.toUpperCase() as ActivityType : create === "log" && sport === "WALK" ? "WALK" : null);
    setQuickLog(logRoute || create === "log");
    setOpen(true);
    return () => {
      setOpen(false);
      setChoosingActivity(false);
      setSelectedLogActivity(null);
    };
  }, [logRoute, activity, create, sport]);

  useEffect(() => {
    const flow = workoutFlow;
    if (!flow) {
      if (previousWorkflow.current) {
        previousWorkflow.current = false;
        setOpen(false);
        setChoosingActivity(false);
        setSelectedLogActivity(null);
        setQuickStartSplit(null);
        setEditing(null);
        setReusing(null);
      }
      return;
    }

    previousWorkflow.current = true;
    setError(null);
    setChoosingActivity(false);
    setSelectedLogActivity(flow.scheduledWorkout?.activityType ?? (flow.quickStartSplit && "activityType" in flow.quickStartSplit ? flow.quickStartSplit.activityType ?? "GYM" : "GYM"));
    setQuickLog(flow.kind !== "schedule");
    setEditing(null);
    setReusing(current => {
      const source = flow.scheduledWorkout ?? null;
      return current && source && current.id === source.id ? current : source;
    });
    setSelected(null);

    setQuickStartSplit(current => {
      const next = flow.kind === "quick" ? flow.quickStartSplit ?? null : null;
      return current && next && current.id === next.id ? current : current === next ? current : next;
    });
    setOpen(true);
  }, [workoutFlow]);

  const updateWorkflowHistory = (flow: WorkoutFlowHistory) => {
    const params = new URLSearchParams(location.search);
    params.set("flow", flow.kind);
    navigate({ search: params.toString() }, { state: { ...locationState, workoutFlow: flow, actionFrom: pathOf(location) } });
  };

  const load = useCallback(async (throwOnError = false) => {
    const currentRequest = ++requestId.current;
    setLoading(true); setPageError(null);
    try {
      const [plans, catalog] = await Promise.all([
        api.request<{ data: Workout[] }>(`/workouts?status=${status}`),
        api.request<{ data: ExerciseOption[] }>("/exercises"),
      ]);
      if (currentRequest === requestId.current) {
        setWorkouts(plans.data);
        setLoadedWorkoutStatus(status);
        setExercises(catalog.data);
      }
    } catch (err) { if (currentRequest === requestId.current) setPageError(err instanceof Error ? err.message : "Could not load workouts"); if (throwOnError) throw err; }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [api, status]);
  useEffect(() => { void load(); }, [load, dataRevision]);
  useEffect(() => {
    if (!reviewSession || sessionAction) {
      setSelected(null);
      return;
    }
    let cancelled = false;
    void api.request<{ data: Workout }>(`/workouts/${encodeURIComponent(reviewSession)}`).then(({ data }) => {
      if (cancelled) return;
      if (data.status === "COMPLETED") {
        navigate(activityDetailPath("workout", data.id), {
          replace: true, state: { returnTo: locationState?.sessionReturnTo ?? locationState?.actionFrom },
        });
      } else if (data.status === "PENDING") setSelected(data);
      else setPageError("This session is no longer available.");
    }).catch(err => { if (!cancelled) setPageError(err instanceof Error ? err.message : "Could not load workout summary"); });
    return () => { cancelled = true; };
  }, [api, reviewSession, sessionAction, navigate, locationState?.actionFrom, locationState?.sessionReturnTo]);

  const saveWorkout = async (value: WorkoutInput) => {
    setLoading(true); setError(null);
    try {
      const path = editing ? `/workouts/${editing.id}` : "/workouts";
      const result = await api.request<{ data: Workout }>(path, { method: editing ? "PATCH" : "POST", body: JSON.stringify(value) });
      clearWorkoutDraft();
      const saved = result.data;
      closeLogDialog();
      const origin = locationState?.actionFrom ?? locationState?.returnTo;
      if (saved.status === "PENDING" && reviewSession === saved.id && locationState?.actionFrom) {
        closePanel();
      } else if (saved.status === "PENDING") {
        const list = trainingPath(saved.activityType ?? "GYM", "scheduled");
        navigate(`${list}?reviewSession=${encodeURIComponent(saved.id)}`, {
          replace: true, state: { actionFrom: origin },
        });
      } else if (saved.status === "CANCELLED") {
        notify.success("Cancelled activity saved.");
        navigate(trainingPath(saved.activityType ?? "GYM", "scheduled"), { replace: true });
      } else if (fromLogFlow && !editing && saved.activityType !== "GYM") {
        notify.success("Activity saved.");
        navigate("/", { replace: true });
      } else {
        navigate(activityDetailPath("workout", saved.id), { replace: true, state: { returnTo: origin, fallback: "/" } });
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save workout"); }
    finally { setLoading(false); }
  };

  const saveRoutine = async (workout: Workout) => {
    if (!routineName.trim()) { setRoutineError("Enter a routine name."); return; }
    if (workout.workoutExercises.some(item => !item.exerciseId)) { setRoutineError("Replace deleted exercises in the workout before saving a routine."); return; }
    setLoading(true); setPageError(null);
    try {
      await api.request("/workouts/templates", { method: "POST", body: JSON.stringify({ activityType: workout.activityType ?? "GYM", title: routineName.trim(), comments: workout.comments ?? "", exercises: workout.workoutExercises.map(item => ({ exerciseId: item.exerciseId, sets: item.sets, reps: item.reps, measurementType: item.measurementType ?? "REPS", weight: item.weight == null ? null : Number(item.weight), isBodyweight: item.isBodyweight ?? false, setEntries: item.setEntries ?? undefined, restSeconds: item.restSeconds, notes: item.notes })) }) });
      setSelected(null); setRoutineSource(null); navigate(trainingPath(workout.activityType ?? "GYM", "saved"), { replace: true }); notify.success((workout.activityType ?? "GYM") === "GYM" ? "Routine saved. Start it from Saved routines." : "Routine saved.");
    } catch (err) { setRoutineError(err instanceof Error ? err.message : "Could not save routine"); }
    finally { setLoading(false); }
  };
  const remove = (workout: Workout) => { setWorkoutToDelete(workout); setDeleteError(null); };
  const confirmRemove = async () => {
    if (!workoutToDelete) return;
    const target = workoutToDelete;
    setLoading(true); setDeleteError(null);
    try { await api.request<void>(`/workouts/${target.id}`, { method: "DELETE" }); if (selected?.id === target.id) setSelected(null); setWorkoutToDelete(null); notify.success("Workout deleted."); await load(); }
    catch (err) { setDeleteError(err instanceof Error ? err.message : "Could not delete workout"); }
    finally { setLoading(false); }
  };

  const startEdit = (workout: Workout) => {
    setStartingScheduledWorkout(false);
    setQuickStartSplit(null); setReusing(null); setEditing(workout); setSelected(null); setError(null); setChoosingActivity(false); setSelectedLogActivity(null); setOpen(true);
  };
  const startScheduledWorkout = (workout: Workout, fromHome = false) => {
    if (!fromHome && workout.activityType && workout.activityType !== "GYM" && !isGpsActivity(workout.activityType)) {
      openPanel({ sessionAction: "start", sessionId: workout.id });
      return;
    }
    const returnTo = fromHome ? locationState?.returnTo ?? locationState?.actionFrom : pathOf(location);
    if (isGpsActivity(workout.activityType)) {
      navigate(gpsActivityTracker(workout.activityType), { replace: fromHome, state: {
        startRun: true, plannedWorkoutId: workout.id, goalKm: Number(workout.distanceKm) || undefined,
        planTitle: workout.title, returnTo,
      } });
      return;
    }
    if (workout.workoutExercises.some(item => !item.exerciseId)) {
      setPageError("Replace deleted exercises before starting this workout.");
      return;
    }
    const begin = () => {
      if (!workout.activityType || workout.activityType === "GYM") {
        navigate(`/workouts/session/${encodeURIComponent(workout.id)}`, {
          replace: fromHome, state: { returnTo },
        });
        return;
      }
      setStartingScheduledWorkout(true);
      setQuickStartSplit(null); setReusing(null); setEditing(workout); setSelected(null); setError(null); setChoosingActivity(false); setSelectedLogActivity(workout.activityType ?? "GYM"); setQuickLog(true); setOpen(true);
    };
    if (!workout.activityType || workout.activityType === "GYM") playWorkoutIntro(begin);
    else begin();
  };
  const reuseWorkout = (workout: Workout) => {
    if (workout.workoutExercises.some((item) => !item.exerciseId)) {
      setPageError("This workout contains a deleted exercise. Edit it and replace the missing exercise before using it again.");
      return;
    }
    if (!sessionAction) {
      updateWorkflowHistory({ kind: "schedule", scheduledWorkout: workout });
      return;
    }
    setStartingScheduledWorkout(false); setQuickStartSplit(null); setEditing(null); setSelected(null); setReusing(workout); setError(null); setChoosingActivity(false); setSelectedLogActivity(null); setOpen(true);
  };
  const quickStartTitle = quickStartSplit && ("comments" in quickStartSplit ? quickStartSplit.title : `${quickStartSplit.title} workout`);
  // Catalog refreshes must not replace the current workout or its selected date.
  const splitCatalog = quickStartSplit && !("comments" in quickStartSplit) ? exercises : undefined;
  const initial = useMemo(() => {
    const source = editing ?? reusing;
    if (!source) {
      if (quickStartSplit && "comments" in quickStartSplit) return {
        activityType: "GYM" as const,
        title: quickStartSplit.title,
        status: "COMPLETED",
        comments: quickStartSplit.comments,
        exercises: quickStartSplit.exercises.map(item => ({
          ...item,
          isCompleted: false,
          setEntries: item.setEntries?.map(set => ({ ...set, isCompleted: false })),
        })),
      };
      return {
        activityType: selectedLogActivity ?? ((sport === "all" ? "GYM" : sport) as ActivityType),
        status: workoutFlow?.kind === "schedule" || create === "schedule" ? "PENDING" : quickLog ? "COMPLETED" : status,
        title: quickStartSplit ? `${quickStartSplit.title} workout` : "",
        ...(quickStartSplit ? { exercises: resolveQuickStartExercises(quickStartSplit, splitCatalog ?? []) } : {}),
      };
    }
    return {
      activityType: source.activityType ?? "GYM",
      wasScheduled: Boolean(source.wasScheduled),
      distanceKm: reusing ? null : source.distanceKm,
      title: source.title,
      scheduledAt: reusing ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : startingScheduledWorkout ? new Date().toISOString() : source.scheduledAt,
      durationSeconds: startingScheduledWorkout || reusing ? null : source.durationSeconds,
      comments: source.comments ?? "",
      status: startingScheduledWorkout ? "COMPLETED" : reusing ? "PENDING" : source.status,
      exercises: source.workoutExercises.filter((exercise) => exercise.exerciseId).map((exercise) => ({
        exerciseId: exercise.exerciseId!, isCompleted: reusing || startingScheduledWorkout ? false : exercise.isCompleted, sets: exercise.sets, reps: exercise.reps, measurementType: exercise.measurementType ?? "REPS", weight: exercise.weight == null ? null : Number(exercise.weight), isBodyweight: exercise.isBodyweight ?? false, setEntries: reusing || startingScheduledWorkout ? exercise.setEntries?.map(set => ({ ...set, isCompleted: false })) : exercise.setEntries ?? undefined, restSeconds: exercise.restSeconds ?? undefined, notes: exercise.notes,
      })),
    };
  }, [editing, reusing, startingScheduledWorkout, sport, quickLog, selectedLogActivity, status, quickStartSplit, splitCatalog, workoutFlow?.kind, create]);
  const scheduling = !choosingActivity && initial.status === "PENDING";
  const compactDialog = choosingActivity || selectedLogActivity === "GYM" || scheduling;

  useEffect(() => {
    const validAction = sessionAction === "edit" || sessionAction === "routine" || sessionAction === "schedule" || sessionAction === "complete" || sessionAction === "start";
    if (!validAction || !sessionId) {
      if (activeSessionAction.current) {
        activeSessionAction.current = "";
        setIntroActivity(null); introAction.current = null; setStartingScheduledWorkout(false);
        setOpen(false); setEditing(null); setReusing(null); setRoutineSource(null);
      }
      return;
    }
    const key = `${sessionAction}:${sessionId}`;
    if (activeSessionAction.current === key) return;
    let cancelled = false;
    void api.request<{ data: Workout }>(`/workouts/${encodeURIComponent(sessionId)}`).then(({ data }) => {
      if (cancelled) return;
      activeSessionAction.current = key;
      setPageError(null);
      if (sessionAction === "start") {
        if (data.status !== "PENDING") { setPageError("This session is already closed."); return; }
        startScheduledWorkout(data, true);
      } else if (sessionAction === "edit") startEdit(data);
      else if (sessionAction === "complete") {
        if (data.status !== "PENDING") { setPageError("This session is already closed."); return; }
        startEdit({ ...data, status: "COMPLETED" });
      } else if (sessionAction === "routine") beginSaveRoutine(data);
      else reuseWorkout(data);
    }).catch(err => {
      if (!cancelled) setPageError(err instanceof Error ? err.message : "Could not open session");
    });
    return () => { cancelled = true; };
  }, [api, sessionAction, sessionId]);
  const workoutsForActivity = workouts.filter(workout => sport === "all" || (workout.activityType ?? "GYM") === sport);
  const filtered = workoutsForActivity.filter(workout => {
    const date = localDateKey(workout.scheduledAt);
    return (logScheduledView || workout.title.toLowerCase().includes(search.toLowerCase())) && (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo);
  }).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "duration" ? (b.durationSeconds ?? -1) - (a.durationSeconds ?? -1) : sort === "sets" ? b.workoutExercises.reduce((sum, item) => sum + item.sets, 0) - a.workoutExercises.reduce((sum, item) => sum + item.sets, 0) : sort === "newest" ? b.scheduledAt.localeCompare(a.scheduledAt) : a.scheduledAt.localeCompare(b.scheduledAt));
  const totalPages = Math.max(1, Math.ceil(filtered.length / 6));
  const requestedPage = Number(routeSearch.get("page"));
  const page = Number.isInteger(requestedPage) ? Math.min(totalPages, Math.max(1, requestedPage)) : 1;
  const setPage = (nextPage: number) => {
    const next = new URLSearchParams(routeSearch);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setRouteSearch(next, { state: location.state });
    window.scrollTo({ top: 0 });
  };
  const nowTimestamp = Date.now();
  const scheduledView = view === "scheduled";
  const scheduleLoaded = scheduledView && loadedWorkoutStatus === status;
  const scheduleActionLabel = sport === "all" || sport === "GYM" ? t("Schedule workout") : t("Schedule session");
  const upcomingSessions = scheduledView ? filtered.filter(workout => new Date(workout.scheduledAt).getTime() >= nowTimestamp) : [];
  if (logScheduledView) upcomingSessions.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
  const visibleUpcoming = upcomingSessions.slice(0, logScheduledView ? 7 : showAllUpcoming ? undefined : 3);
  const missedSessions = scheduledView ? filtered.filter(workout => new Date(workout.scheduledAt).getTime() < nowTimestamp) : [];
  const visibleMissed = showAllMissed ? missedSessions : missedSessions.slice(0, 7);
  const pageItems = filtered.slice((page - 1) * 6, page * 6);
  const visible = logScheduledView ? visibleUpcoming : pageItems;
  const pageNumbers: (number | "ellipsis")[] = totalPages <= 5
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : page <= 3
      ? [1, 2, 3, 4, "ellipsis", totalPages]
      : page >= totalPages - 2
        ? [1, "ellipsis", totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
        : [1, "ellipsis", page - 1, page, page + 1, "ellipsis", totalPages];
  const scheduledCard = (workout: Workout, missed = false) => <WorkoutCard key={workout.id} workout={workout} exercisesCatalog={exercises} busy={loading} compact missed={missed} view={() => openPanel({ reviewSession: workout.id })} start={() => startScheduledWorkout(workout)} edit={() => openSessionAction(workout, "edit")} reuse={() => openSessionAction(workout, "schedule")} save={() => openSessionAction(workout, "routine")} complete={() => openSessionAction(workout, "complete")} remove={() => remove(workout)} />;
  const createNew = () => {
    if (status === "COMPLETED" && isMobile() && sport !== "WALK") {
      navigate("/log", { state: { returnTo: pathOf(location) } });
      return;
    }
    openPanel({ create: status === "COMPLETED" ? "log" : "schedule" });
  };
  const startWorkout = () => {
    playWorkoutIntro(() => updateWorkflowHistory({ kind: "new", draftId: createWorkoutDraftId() }));
  };
  const startQuickWorkout = (split: QuickWorkoutSplit | WorkoutTemplate) => {
    const begin = () => updateWorkflowHistory({ kind: "quick", quickStartSplit: split, draftId: createWorkoutDraftId() });
    if (!("activityType" in split) || !split.activityType || split.activityType === "GYM") playWorkoutIntro(begin);
    else begin();
  };
  const startSavedRoutine = (routine: WorkoutTemplate) => {
    playWorkoutIntro(() => navigate(`/workouts/session/${encodeURIComponent(routine.id)}?source=routine`, {
      replace: Boolean(routineId),
      state: { returnTo: routineId ? locationState?.actionFrom : pathOf(location) },
    }));
  };
  const openRoutineEditor = (routine?: WorkoutTemplate) => {
    openPanel({ routine: routine?.id ?? "new" });
  };
  const closeLogDialog = () => { setStartingScheduledWorkout(false); setOpen(false); setChoosingActivity(false); setSelectedLogActivity(null); setEditing(null); setReusing(null); setQuickStartSplit(null); setError(null); };
  const cancelWorkoutEdit = () => {
    if (picker.exercisePickerOpen) { picker.onExercisePickerOpenChange(false); return; }
    clearWorkoutDraft();
    if (logRoute) { returnFrom(navigate, locationState?.returnTo, activity ? "/log" : "/"); return; }
    if (workoutFlow) { returnFrom(navigate, locationState?.actionFrom, location.pathname); return; }
    if (sessionAction === "start" && locationState?.returnTo) { returnFrom(navigate, locationState.returnTo, location.pathname); return; }
    if (sessionAction || create) { closePanel(); return; }
    closeLogDialog();
  };
  const handleLogDialogChange = (value: boolean) => {
    if (value) setOpen(true); else cancelWorkoutEdit();
  };
  const openChosenActivity = (activity: ActivityType) => {
    setIntroActivity(null);
    const destination = isGpsActivity(activity) ? gpsActivityHome(activity) : activity === "GYM"
      ? trainingPath("GYM", "discover") : `/log/${activity.toLowerCase()}`;
    navigate(destination, { state: { fromLog: true, returnTo: pathOf(location) } });
  };
  return <div className={`workouts-page grid min-w-0 gap-5 ${discoverView ? "mx-auto w-full max-w-[440px] max-md:px-1 max-md:pt-1" : ""} [&_button:not(:disabled)]:cursor-pointer [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-moss [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-[.45]`}>
    {flowKind && !workoutFlow && <div role="alert" className="flex items-center justify-between gap-2 bg-surface p-3 text-sm">
      {t("This workout draft is unavailable. Please start again.")}
      <button type="button" className="p-2 text-accent" onClick={() => {
        const next = new URLSearchParams(routeSearch);
        next.delete("flow");
        next.delete("picker");
        setRouteSearch(next, { replace: true });
      }}>{t("Dismiss")}</button>
    </div>}
    {introActivity && <ActivityIntro activity={introActivity} onComplete={() => {
      const action = introAction.current;
      introAction.current = null;
      if (action) { setIntroActivity(null); action(); }
      else openChosenActivity(introActivity);
    }} />}
    {logScheduledView && <header className="flex items-center gap-2">
      <BackButton onClick={() => returnFrom(navigate, locationState?.returnTo, "/workouts/gym/discover")} label="Back to workout" /><h1 className="text-xl font-semibold tracking-tight">{t('Scheduled workouts')}</h1>
    </header>}
    {discoverView ? <>
      <header className="mb-0.5 flex items-center gap-3">
        {fromLogFlow && <BackButton onClick={() => returnFrom(navigate, locationState?.returnTo, "/log")} label="Back to activity selection" />}
        <h1 className="flex-1 text-2xl font-bold leading-tight tracking-tight">{t('Workout')}</h1>
        {fromLogFlow && <ProfileButton onNavigate={() => navigate("/profile")} />}
      </header>
    <Feedback error={pageError} />
    <WorkoutDiscover onStart={startWorkout} onQuickStart={startQuickWorkout} onStartRoutine={startSavedRoutine}
      onPrograms={() => {
        goToView("GYM", "programs");
      }}
      onSchedule={routine => routine ? reuseWorkout(scheduledSession(routine, exercises)) : goToView("GYM", "scheduled")}
      onCreateRoutine={() => openRoutineEditor()} onEditRoutine={routine => openRoutineEditor(routine)} exercises={exercises} />
    </> : <>
    {logPrograms && !programId && <header className="flex items-center gap-2">
      <BackButton onClick={() => returnFrom(navigate, locationState?.returnTo, "/workouts/gym/discover")} label="Back to workout" />
      <h1 className="text-2xl font-semibold tracking-tight">{t('Programs')}</h1>
    </header>}
    {!programDetail && !logPrograms && !logScheduledView && <>
    <section className="training-filters grid gap-2.5" aria-label={t("Training filters")}>
      <header className="hidden items-center justify-between gap-6 md:flex"><div><h1 className="text-[28px] font-bold leading-tight tracking-tight">{t('Training')}</h1><p className="mt-2 text-[13px] leading-relaxed text-muted">{t('Log and review every session.')}</p></div><div className="flex items-center gap-2">{sport === "RUN" && !savedView && !programView && <Link to="/run-tracker" state={{ startRun: true, returnTo: pathOf(location) }} className="inline-flex min-h-11 items-center justify-center bg-action px-4 text-sm font-bold text-on-bright hover:bg-action-hover">Start run</Link>}{!savedView && !programView && <Button className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-none px-4 text-xs font-semibold" onClick={createNew}>{status === "PENDING" && !savedView && !programView ? <CalendarPlus size={17} /> : <Plus size={17} />}{status === "PENDING" && !savedView && !programView ? scheduleActionLabel : sport === "all" ? t("Log activity") : sport === "GYM" ? t("Log workout") : `${t("Log")} ${activityLabel(sport).toLowerCase()}`}</Button>}</div></header>
        <div className="training-view-tabs grid grid-cols-4 gap-1 border border-line bg-surface p-1" role="group" aria-label={`${(sport === "all" ? "All activities" : activityLabel(sport))} views`}>
          {[{ id: "COMPLETED", label: "Completed", icon: <Check size={15} aria-hidden="true" /> }, { id: "PENDING", label: "Scheduled", icon: <CalendarDays size={15} aria-hidden="true" /> }].map(item => <button className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] text-muted transition-colors hover:text-ink aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" type="button" key={item.id} aria-pressed={!savedView && !programView && status === item.id} onClick={() => { goToView(sport, item.id === "PENDING" ? "scheduled" : "completed"); }}>{item.icon}<span>{t(item.label)}</span></button>)}
          <button className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] text-muted transition-colors hover:text-ink aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" type="button" aria-label={t("Saved routines")} aria-pressed={savedView} onClick={() => { goToView(sport, "saved"); }}><Bookmark size={15} aria-hidden="true" /><span>{t('Routines')}</span></button>
          <button className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] text-muted transition-colors hover:text-ink aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" type="button" aria-label={t("Recommended programs")} aria-pressed={programView} onClick={() => { goToView(sport, "programs"); }}><Layers3 size={15} aria-hidden="true" /><span>{t('Programs')}</span></button>
        </div>
      <div className="training-activity-filters flex min-w-0 snap-x snap-proximity flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden" aria-label={t("Filter by activity type")}>
        {[{ id: "all", label: "All" }, ...activityTypes].map(filter => {
          const selected = sport === (filter.id === "all" ? "all" : filter.id);
          return <button key={filter.id} type="button" aria-pressed={selected} onClick={() => { goToView(filter.id === "all" ? "all" : filter.id, view); setPageError(null); }} className={`inline-flex min-h-10.5 shrink-0 snap-start items-center justify-center gap-2 border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${selected ? "border-accent bg-action text-on-bright" : "border-line bg-surface text-muted hover:bg-soft hover:text-ink"}`}><span className="shrink-0 [&>svg]:block" aria-hidden="true"><ActivityTypeIcon type={filter.id.toUpperCase()} size={16} /></span>{t(filter.label)}</button>;
        })}
      </div>
      <div className="training-search-wrap grid gap-3">
        {sport === "WALK" && !savedView && !programView && <Link to={gpsActivityHome("WALK")} state={{ returnTo: pathOf(location) }}
          className="inline-flex min-h-11 w-fit items-center justify-center gap-2 bg-action px-4 text-sm font-semibold text-on-bright hover:bg-action-hover">
          <Play size={15} fill="currentColor" aria-hidden="true" />{t("Start walk")}
        </Link>}

        <div className={`training-filter-controls grid min-w-0 items-center gap-2 ${savedView || programView ? "training-search-only" : ""}`}><label className="flex min-h-11 w-full min-w-0 max-w-75 items-center gap-2.5 rounded-lg border border-line bg-transparent px-3 text-muted focus-within:border-moss focus-within:outline-2 focus-within:outline-accent-soft md:px-3.5"><Search size={16} aria-hidden="true" /><input className="w-full min-w-0 bg-transparent text-xs text-ink outline-none placeholder:text-muted" aria-label={`Search ${(sport === "all" ? "All activities" : activityLabel(sport))}`} placeholder={programView ? t("Search programs") : savedView ? t("Search saved workouts") : t("Search sessions")} value={search} onChange={(event) => setSearch(event.target.value)} />{search && <button type="button" className="grid size-7 shrink-0 place-items-center rounded text-muted hover:bg-soft" aria-label={t("Clear search")} onClick={() => setSearch("")}><X size={14} /></button>}</label>{!savedView && !programView && <SortControl className="max-md:hidden" value={sort} onChange={setSort} label="Sort sessions" options={sortOptions} /> }
        {!savedView && !programView && <>
          <button type="button" title={t("Filters")} aria-label={t("Filters")} aria-expanded={mobileFiltersOpen} aria-controls="training-mobile-filter-panel" className={`training-filter-toggle grid size-10 place-items-center md:hidden ${hasDateFilter || sort !== "newest" || mobileFiltersOpen ? "bg-accent-soft text-accent" : "bg-surface text-muted"}`} onClick={() => setMobileFiltersOpen(open => !open)}><SlidersHorizontal size={17} aria-hidden="true" /></button>
          {mobileFiltersOpen && <div id="training-mobile-filter-panel" className="training-mobile-filter-panel col-span-2 grid min-w-0 gap-4 border border-line bg-surface p-4 md:hidden" onKeyDown={event => { if (event.key === "Escape") setMobileFiltersOpen(false); }}>
            <div className="flex items-center justify-between"><strong className="text-sm">{t("Filters")}</strong><button type="button" className="grid size-8 place-items-center text-muted" aria-label={t("Close filters")} onClick={() => setMobileFiltersOpen(false)}><X size={17} /></button></div>
            <label className="grid gap-2 text-xs font-semibold text-muted">{t("Sort sessions")}<select className="min-h-11 w-full border border-line bg-canvas px-3 text-sm text-ink" value={sort} onChange={event => setSort(event.target.value)}>{sortOptions.map(option => <option key={option.id} value={option.id}>{t(option.label)}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label={t("Date presets")}>
              <span className="col-span-2 text-xs font-semibold text-muted">{t("Date range")}</span>
              {datePresets.map(preset => <button key={preset.id} type="button" aria-pressed={activeDatePreset?.id === preset.id} className={`min-h-10 px-2 text-xs font-semibold ${activeDatePreset?.id === preset.id ? "bg-action text-on-bright" : "bg-canvas text-ink"}`} onClick={() => { filter({ from: preset.from, to: preset.to }); }}>{t(preset.label)}</button>)}
            </div>
            <div className="grid gap-3">
              <label className="grid min-w-0 gap-1.5 text-xs text-muted">{t("From date")}<input type="date" className="min-h-11 w-full min-w-0 border border-line bg-canvas px-3 text-sm text-ink" value={dateFrom} max={dateTo || undefined} onChange={event => filter({ from: event.target.value })} /></label>
              <label className="grid min-w-0 gap-1.5 text-xs text-muted">{t("To date")}<input type="date" className="min-h-11 w-full min-w-0 border border-line bg-canvas px-3 text-sm text-ink" value={dateTo} min={dateFrom || undefined} onChange={event => filter({ to: event.target.value })} /></label>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line pt-3"><button type="button" className="min-h-10 px-1 text-xs font-semibold text-accent" onClick={() => { filter({ from: "", to: "", sort: "" }); }}>{t("Clear filters")}</button><button type="button" className="min-h-10 bg-action px-5 text-xs font-semibold text-on-bright" onClick={() => setMobileFiltersOpen(false)}>{t("Done")}</button></div>
          </div>}
        </>}
        {!savedView && !programView && !logScheduledView && <details ref={dateFilterRef} className="relative justify-self-start max-md:hidden" onKeyDown={event => { if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary")?.focus(); } }}>
          <summary className={`inline-flex min-h-10 cursor-pointer list-none items-center gap-2 px-3 text-xs font-semibold [&::-webkit-details-marker]:hidden ${hasDateFilter ? "bg-accent-soft text-accent" : "bg-surface text-muted"}`}><CalendarDays size={16} aria-hidden="true" />{hasDateFilter ? t("Date range") : t("Date")}<span aria-hidden="true">▾</span></summary>
          <div className="absolute left-0 top-full z-40 mt-1 grid w-64 max-w-[calc(100vw-3rem)] gap-3 border border-line bg-surface p-3 shadow-lg">
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label={t("Date presets")}>
              {datePresets.map(preset => <button key={preset.id} type="button" aria-pressed={activeDatePreset?.id === preset.id} className={`min-h-10 px-2 text-xs font-semibold ${activeDatePreset?.id === preset.id ? "bg-action text-on-bright" : "bg-soft text-ink hover:bg-accent-soft"}`} onClick={() => { filter({ from: preset.from, to: preset.to }); if (dateFilterRef.current) dateFilterRef.current.open = false; }}>{t(preset.label)}</button>)}
            </div>
            <p className="text-xs font-semibold text-muted">{t("Custom date range")}</p>
            <label className="grid gap-1 text-xs text-muted">{t("From date")}<input type="date" className="min-h-10 w-full border border-line bg-canvas px-2 text-sm text-ink" value={dateFrom} max={dateTo || undefined} onChange={event => filter({ from: event.target.value })} /></label>
            <label className="grid gap-1 text-xs text-muted">{t("To date")}<input type="date" className="min-h-10 w-full border border-line bg-canvas px-2 text-sm text-ink" value={dateTo} min={dateFrom || undefined} onChange={event => filter({ to: event.target.value })} /></label>
            <div className="flex justify-between gap-2"><button type="button" className="min-h-10 px-2 text-xs font-semibold text-accent" onClick={() => { filter({ from: "", to: "" }); if (dateFilterRef.current) dateFilterRef.current.open = false; }}>{t("Clear dates")}</button><button type="button" className="min-h-10 bg-action px-3 text-xs font-semibold text-on-bright" onClick={() => { if (dateFilterRef.current) dateFilterRef.current.open = false; }}>{t("Done")}</button></div>
          </div>
        </details>}
        </div>
      </div>
    </section>
    </>}
    {(savedView || programView) && <Feedback error={pageError} />}
    {programView ? <WorkoutPrograms key={`${sport}:${programId ?? ""}`}
      programId={programId} compact={logPrograms}
      onSelect={program.open} onBack={program.close}
      section={sport as ActivityType | "all"} exercises={exercises} schedule={reuseWorkout} startRoutine={startQuickWorkout} search={search} /> : savedView ? <SavedWorkouts onStartRoutine={startSavedRoutine} onEditRoutine={openRoutineEditor} key={sport} sport={sport as ActivityType | "all"} exercises={exercises} schedule={workout => updateWorkflowHistory({ kind: "schedule", scheduledWorkout: workout })} search={search} /> : <>
    {scheduledView ? <>
      <Feedback error={pageError} loading={loading || (!scheduleLoaded && !pageError)} />
      {scheduleLoaded && logScheduledView && filtered.length > 0 && (
        <button type="button" className="inline-flex min-h-10 items-center gap-1.5 justify-self-start text-sm font-semibold text-accent" onClick={createNew}>
          <Plus size={15} aria-hidden="true" />
          {scheduleActionLabel}
        </button>
      )}
      {scheduleLoaded && !pageError && (
        <section className="grid gap-2.5" aria-labelledby="scheduled-upcoming-heading">
          <div className="flex min-w-0 items-center justify-between gap-2"><div className="flex min-w-0 items-baseline gap-1.5"><h2 id="scheduled-upcoming-heading" className="text-lg font-bold">{t("Upcoming")}</h2><span className="shrink-0 text-xs text-muted">{upcomingSessions.length} {upcomingSessions.length === 1 ? "session" : "sessions"}</span></div>{!logScheduledView && <button type="button" className="inline-flex min-h-10 shrink-0 items-center gap-1 px-1 text-xs font-semibold text-accent" onClick={createNew}><Plus size={14} aria-hidden="true" />{scheduleActionLabel}</button>}</div>
          {visibleUpcoming.length > 0 ? <div className="grid gap-2">{visibleUpcoming.map(workout => scheduledCard(workout))}</div> : <div className="bg-activity-card px-6 py-10 text-center">
            <CalendarDays size={22} className="mx-auto box-content bg-soft p-3 text-muted" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold">
              {search || hasDateFilter ? t("No matching sessions") : t("No upcoming workouts")}
            </h3>
            {search || hasDateFilter ? <button type="button" className="mt-2 min-h-10 text-sm text-accent hover:underline" onClick={() => { filter({ q: "", from: "", to: "" }); }}>{t("Clear filters")}</button>
              : <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">{t("Schedule a workout and it will appear here.")}</p>}
          </div>}
          {!logScheduledView && upcomingSessions.length > 3 && <button type="button" aria-expanded={showAllUpcoming} className="min-h-10 justify-self-center px-3 text-sm font-semibold text-accent" onClick={() => setShowAllUpcoming(value => !value)}>{showAllUpcoming ? t("Show less") : `See ${upcomingSessions.length - 3} more`}</button>}
        </section>
      )}
      {scheduleLoaded && missedSessions.length > 0 && <section className="grid gap-2.5" aria-labelledby="scheduled-missed-heading">
        <div className="flex items-center justify-between gap-3"><div className="flex items-baseline gap-1.5"><h2 id="scheduled-missed-heading" className="text-lg font-bold">{t('Missed')}</h2><span className="text-[11px] text-muted">{missedSessions.length} {missedSessions.length === 1 ? "workout" : "workouts"}</span></div></div>
        <div className="grid gap-2">{visibleMissed.map(workout => scheduledCard(workout, true))}</div>
        {missedSessions.length > 7 && <button type="button" className="min-h-10 justify-self-center px-3 text-xs font-semibold text-accent hover:underline" aria-expanded={showAllMissed} onClick={() => setShowAllMissed(value => !value)}>{showAllMissed ? "Show less" : `Show all ${missedSessions.length} missed workouts`}</button>}
      </section>}
    </> : <>
      <Feedback error={pageError} loading={loading} />
      {!loading && !pageError && <section className="flex min-w-0 items-center justify-between gap-3" aria-label={t("Completed sessions")}>
        <div className="flex min-w-0 items-baseline gap-1.5"><h2 className="text-sm font-bold">{t("Completed")}</h2><span className="whitespace-nowrap text-[11px] text-muted">{filtered.length} {filtered.length === 1 ? t("session") : t("sessions")}</span></div>
        <button type="button" className="inline-flex min-h-10 shrink-0 items-center gap-1 text-xs font-semibold text-accent hover:underline md:hidden" onClick={createNew}><Plus size={14} aria-hidden="true" />{sport === "WALK" ? t("Log manually") : t("Log activity")}</button>
      </section>}
      {!loading && !pageError && hasDateFilter && !visible.length && <section className="py-8 text-center"><h2 className="text-lg font-semibold">{t("No matching sessions")}</h2><button type="button" className="mt-2 min-h-11 px-3 text-sm font-semibold text-accent" onClick={() => { filter({ from: "", to: "" }); }}>{t("Clear dates")}</button></section>}
      {!loading && visible.length > 0 && <div className="-my-1 hidden text-xs text-muted md:block"><span>Showing {(page - 1) * 6 + 1}–{(page - 1) * 6 + visible.length} of {filtered.length} {filtered.length === 1 ? "session" : "sessions"}</span></div>}
      <div className="grid min-w-0 grid-cols-1 gap-3.5">{visible.map((workout) => <WorkoutCard key={workout.id} workout={workout} exercisesCatalog={exercises} busy={loading} view={() => openActivity("workout", workout.id)} start={() => startScheduledWorkout(workout)} edit={() => openSessionAction(workout, "edit")} reuse={() => openSessionAction(workout, "schedule")} save={() => openSessionAction(workout, "routine")} complete={() => openSessionAction(workout, "complete")} remove={() => remove(workout)} />)}</div>
      {!logScheduledView && totalPages > 1 && <nav className="mt-2 flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Session pagination"><span className="text-center text-[11px] text-muted sm:text-left">Page {page} of {totalPages}</span><div className="flex items-center justify-center gap-1"><button type="button" className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}><ChevronLeft size={17} aria-hidden="true" /></button>{pageNumbers.map((pageNumber, index) => pageNumber === "ellipsis" ? <span key={`ellipsis-${index}`} className="grid size-8 place-items-center text-xs text-subtle" aria-hidden="true">…</span> : <button key={pageNumber} type="button" className="grid size-10 shrink-0 place-items-center rounded-lg text-xs font-medium text-muted transition-colors hover:bg-soft hover:text-ink aria-current:bg-accent-soft aria-current:text-accent" aria-label={`Page ${pageNumber}`} aria-current={page === pageNumber ? "page" : undefined} disabled={loading} onClick={() => setPage(pageNumber)}>{pageNumber}</button>)}<button type="button" className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}><ChevronRight size={17} aria-hidden="true" /></button></div></nav>}
      {!loading && !pageError && !hasDateFilter && !visible.length && <Card className="mt-5 rounded-none border-0 bg-activity-card shadow-none"><CardContent className="px-6 py-11 text-center"><CalendarDays className="mx-auto box-content rounded-xl bg-soft p-3 text-muted" size={24} /><h2 className="mt-4 text-lg font-medium tracking-[-.02em]">{search ? t("No matching sessions") : status === "PENDING" ? t("Your next session starts here") : t("No sessions here yet")}</h2><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">{search ? t("Try another workout name.") : sport === "GYM" ? t("Build a workout with your exercises, sets, and reps.") : sport === "all" ? t("Log an activity or schedule your next session.") : `Add a ${activityLabel(sport).toLowerCase()} session or schedule your next one.`}</p></CardContent></Card>}
    </>}
    </>}
    </>}
    {routineId && (savedView || discoverView) && <RoutineRoute key={routineId} id={routineId}
      sport={sport as ActivityType | "all"} exercises={exercises} onClose={closePanel} onStart={startSavedRoutine} />}
    <Dialog open={Boolean(workoutToDelete)} onOpenChange={value => { if (!value && !loading) { setWorkoutToDelete(null); setDeleteError(null); } }} title={t("Delete workout?")} description={workoutToDelete ? `“${workoutToDelete.title}” will be permanently deleted.` : undefined} popup className="!w-[min(440px,100vw)]" contentClassName="!mt-4">
      {workoutToDelete && <div className="grid gap-3"><Feedback error={deleteError} /><div className="grid grid-cols-2 gap-2"><Button variant="outline" className="rounded-none" type="button" disabled={loading} onClick={() => setWorkoutToDelete(null)}>{t('Cancel')}</Button><Button className="rounded-none" type="button" disabled={loading} onClick={() => void confirmRemove()}>{loading ? t("Deleting…") : t("Delete workout")}</Button></div></div>}
    </Dialog>
    <Dialog page open={Boolean(routineSource)} onOpenChange={value => { if (!value && !loading) { setRoutineSource(null); closePanel(); } }} title={t("Save as routine")} className="!flex !flex-col !overflow-hidden !pb-0 [&>header]:shrink-0" contentClassName="!mt-4 !flex !min-h-0 !flex-1 !flex-col !overflow-hidden">
      {routineSource && <form className="flex min-h-0 flex-1 flex-col" onSubmit={event => { event.preventDefault(); void saveRoutine(routineSource); }}>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-5">
          <p className="text-sm leading-relaxed text-muted">{t("Keep this workout as your own reusable session, like Push day or Pull day.")}</p>
          <Field label={t("Routine name")} value={routineName} onChange={event => setRoutineName(event.target.value)} placeholder="e.g. Push day" required maxLength={200} />
          {routineSource.workoutExercises.length > 0 && <section className="bg-surface p-3">
            <h3 className="mb-2 text-sm font-semibold">{routineSource.workoutExercises.length} {t(routineSource.workoutExercises.length === 1 ? "exercise" : "exercises")}</h3>
            <ul className="grid gap-1">{routineSource.workoutExercises.map(item => <li key={item.id} className="flex min-w-0 items-center gap-2 bg-soft px-2 py-1.5">
              <ExerciseGif name={item.exerciseName} compact still /><span className="min-w-0 flex-1 text-xs font-medium wrap-anywhere">{item.exerciseName}</span><span className="shrink-0 text-xs text-muted">{item.sets} {t(item.sets === 1 ? "set" : "sets")}</span>
            </li>)}</ul>
          </section>}
          <p className="bg-accent-soft px-3 py-3 text-xs leading-relaxed text-ink">{t("Exercises, sets, reps, weights, rest and notes are copied. The original workout and its progress stay unchanged.")}</p>
          <Feedback error={routineError} />
        </div>
        <footer className="shrink-0 border-t border-line bg-canvas pt-3 pb-[max(12px,env(safe-area-inset-bottom))]"><Button className="min-h-12 w-full justify-center" type="submit" disabled={loading}>{t('Save routine')}</Button></footer>
      </form>}
    </Dialog>
    <Dialog open={open} onOpenChange={handleLogDialogChange}
      page={Boolean(!choosingActivity && (scheduling || editing || reusing) && ((editing ?? reusing)?.activityType ?? initial.activityType ?? "GYM") === "GYM")}
      compactMobileHeader={compactDialog}
      className={`${compactDialog ? "!bg-canvas" : ""} ${choosingActivity ? "max-md:!pt-[max(24px,env(safe-area-inset-top))]" : "!flex !flex-col !overflow-hidden !pb-0 max-md:!pb-0 [&>div:first-child]:shrink-0"}`}
      title={choosingActivity ? t("Choose an activity") : editing && (editing.activityType ?? "GYM") === "GYM" ? t("Edit workout") : editing ? scheduling ? t("Edit scheduled session") : t("Edit activity")
        : scheduling ? initial.activityType === "GYM" ? t("Schedule workout") : t("Schedule session")
        : quickStartTitle || (selectedLogActivity === "GYM" ? t("New workout") : selectedLogActivity === "WALK" ? t("Log walk") : t("Log activity"))}
      titleClassName={editing || choosingActivity || (selectedLogActivity === "GYM" && !scheduling) ? "!text-2xl !font-bold tracking-tight" : ""}
      contentClassName={`${compactDialog ? "!mt-4" : ""} ${choosingActivity ? "" : "!flex !min-h-0 !flex-1 !flex-col !overflow-hidden"}`}
      description={selectedLogActivity === "GYM" && !scheduling ? undefined : choosingActivity ? t("Pick what you want to track today") : compactDialog ? undefined : t("Choose your activity and record your session.")}>
      {choosingActivity ? <div className="grid gap-2" aria-label={t("Activity types")}>
        <label className="mb-1 flex h-13 items-center gap-3 border border-accent px-4 text-accent">
          <Search size={20} aria-hidden="true" /><input type="search" value={activityQuery} onChange={event => setActivityQuery(event.target.value)} className="w-full min-w-0 bg-transparent text-sm text-ink outline-none" placeholder={t("Search activities")} aria-label={t("Search activities")} />
        </label>
        {activityTypes.filter((activity, index) => (showMoreActivities || activityQuery.trim() || index < 5) && `${activityChoiceDetails[activity.id].title} ${activityChoiceDetails[activity.id].subtitle}`.toLowerCase().includes(activityQuery.trim().toLowerCase())).map(activity => {
          const detail = activityChoiceDetails[activity.id];
          return (
            <button key={activity.id} type="button"
              onClick={() => {
                if (isGpsActivity(activity.id) || activity.id === "GYM") openChosenActivity(activity.id);
                else setIntroActivity(activity.id);
              }}
              className="group flex min-h-16 min-w-0 items-center gap-3 bg-surface px-3.5 py-2 text-left transition-colors hover:bg-soft">
              <span className="grid size-10 shrink-0 place-items-center bg-action text-on-bright">
                <ActivityTypeIcon type={activity.id} size={21} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block wrap-anywhere text-sm font-semibold leading-tight text-ink">{t(detail.title)}</span>
                <span className="mt-1 block wrap-anywhere text-[11px] leading-tight text-muted">{t(detail.subtitle)}</span>
              </span>
              <ChevronRight size={19} aria-hidden="true" className="shrink-0 text-muted" />
            </button>
          );
        })}
        {!activityQuery.trim() && <button type="button" aria-expanded={showMoreActivities} onClick={() => setShowMoreActivities(current => !current)} className="min-h-12 text-sm font-semibold text-accent">{showMoreActivities ? t("Show less") : t("See more")}</button>}
        {(!activityQuery.trim() || "nutrition add food".includes(activityQuery.trim().toLowerCase())) && <button type="button" onClick={() => { closeLogDialog(); navigate("/nutrition"); }} className="flex min-h-16 items-center gap-3 bg-surface px-3.5 text-left"><span className="grid size-10 place-items-center bg-action text-on-bright"><Utensils size={20} /></span><span className="flex-1"><strong className="block text-sm">{t("Nutrition")}</strong><span className="block text-xs text-muted">{t("Add food")}</span></span><ChevronRight size={19} className="text-muted" /></button>}
        {(!activityQuery.trim() || "log weight add weight measurements".includes(activityQuery.trim().toLowerCase())) && <button type="button" onClick={() => { closeLogDialog(); navigate("/nutrition/weight/add", { replace: true, state: { from: locationState?.returnTo === "/" ? "/" : "/nutrition" } }); }} className="flex min-h-16 items-center gap-3 bg-surface px-3.5 text-left"><span className="grid size-10 place-items-center bg-action text-on-bright"><Scale size={20} /></span><span className="flex-1"><strong className="block text-sm">{t("Log weight")}</strong><span className="block text-xs text-muted">Add a weight entry</span></span><ChevronRight size={19} className="text-muted" /></button>}
      </div> : <WorkoutForm onCancel={cancelWorkoutEdit} exercises={exercises} initial={initial} draftKey={workoutDraftKey}
        onSubmit={saveWorkout} submitting={loading} error={error} fullWidthActions
        activityTypeLocked={Boolean(selectedLogActivity)}
        scheduleMode={scheduling ? editing ? "edit" : "create" : undefined} showWorkoutTimer={!editing && !scheduling} editLogMode={Boolean(editing && !scheduling)}
        startTimerOnOpen={!scheduling && (Boolean(quickStartSplit) || startingScheduledWorkout || (!editing && selectedLogActivity === "GYM"))}
        {...picker}
        submitLabel={startingScheduledWorkout ? "Finish" : editing ? "Save changes" : selectedLogActivity === "GYM" ? "Finish" : "Save activity"}
        scheduledSubmitLabel={editing ? "Save changes" : "Schedule"} />}
    </Dialog>
    <Dialog page={showWorkoutSaved} open={Boolean(selected)} onOpenChange={(value) => { if (!value) closeWorkoutReview(); }} className={showWorkoutSaved ? "!flex !flex-col !overflow-hidden !pb-0 max-md:!pb-0 [&>div:first-child]:shrink-0" : ""} contentClassName={showWorkoutSaved ? "!flex !min-h-0 !flex-1 !flex-col !overflow-hidden" : ""} title={selected?.title ?? "Session"} description={!showWorkoutSaved && selected ? `${activityLabel(selected.activityType)} · ${prettyDate(selected.scheduledAt)}${selected.status === "PENDING" ? ` · ${new Date(selected.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""} · ${selected.status === "PENDING" ? "Scheduled" : selected.status === "COMPLETED" ? "Completed" : "Cancelled"}` : undefined}>
      {selected && <div className={showWorkoutSaved ? "flex min-h-0 flex-1 flex-col" : ""}>
        <div className={showWorkoutSaved ? "min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-5" : "space-y-5"}>
        {showWorkoutSaved && <p className="text-xs text-muted">{t(activityLabel(selected.activityType))} · {prettyDate(selected.scheduledAt)}{selected.status === "PENDING" ? ` · ${new Date(selected.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""} · {t(selected.status === "PENDING" ? "Scheduled" : "Completed")}</p>}
        {showWorkoutSaved && <div role="status" className="flex items-center gap-3 bg-action px-4 py-5 text-on-bright">
          <span className="grid size-10 shrink-0 place-items-center bg-white text-action">{selected.status === "PENDING" ? <CalendarDays size={20} aria-hidden="true" /> : <Check size={20} strokeWidth={2.5} aria-hidden="true" />}</span>
          <div>
            <p className="text-base font-bold leading-tight">{selected.status === "PENDING" ? t("Workout scheduled") : t("Workout saved")}</p>
            <p className="mt-1 text-xs opacity-90">{selected.status === "PENDING" ? t("Ready for your next session") : t("Your session is complete")}</p>
          </div>
        </div>}
        {showWorkoutSaved && (selected.status === "COMPLETED" || selected.status === "PENDING") && <>
          <div className="grid grid-cols-3 gap-2" aria-label="Workout summary">
            {[
              ["Exercises", String(selected.workoutExercises.length)],
              ["Sets", String(workoutSetCount(selected))],
              selected.status === "PENDING" ? ["Status", t("Scheduled")] : ["Duration", selected.durationSeconds == null ? "—" : `${Math.floor(selected.durationSeconds / 60)}m ${selected.durationSeconds % 60}s`],
            ].map(([label, value]) => <div key={label} className="min-w-0 bg-activity-card px-3 py-3.5">
              <p className="text-[11px] text-muted">{t(label)}</p>
              <p className="mt-1.5 text-lg font-bold leading-none tabular-nums sm:text-xl">{value}</p>
            </div>)}
          </div>
          <div className="pt-1"><h3 className="text-base font-semibold">{t("Exercises")}</h3>
            <p className="mt-0.5 text-xs text-muted">{selected.workoutExercises.length} {selected.workoutExercises.length === 1 ? "exercise" : "exercises"} · {workoutSetCount(selected)} {workoutSetCount(selected) === 1 ? "set" : "sets"}</p>
          </div>
        </>}
        {selected.distanceKm != null && <p className="text-sm text-muted">Distance · {Number(selected.distanceKm).toFixed(2)} km</p>}
        {!showWorkoutSaved && selected.durationSeconds != null && <p className="text-sm text-muted">Workout duration · {Math.floor(selected.durationSeconds / 60)}m {selected.durationSeconds % 60}s</p>}
        {selected.workoutExercises.map(item => {
          const timed = item.measurementType === "TIME";
          const amount = timed ? "sec" : "reps";

          if (showWorkoutSaved && (selected.status === "COMPLETED" || selected.status === "PENDING")) {
            const entries = item.setEntries?.length ? item.setEntries : Array.from({ length: item.sets }, () => ({ reps: item.reps, weight: item.weight, isBodyweight: item.isBodyweight }));
            return <section key={item.id} className="bg-activity-card px-3.5 py-4">
              <ExerciseRow name={item.exerciseName} sets={entries.length} />
              <div className="mt-4 grid grid-cols-[0.6fr_1fr_1fr] gap-2 px-3 text-[11px] text-muted">
                <span>{t("Set")}</span><span>{t(timed ? "Time" : "Reps")}</span><span>{t("Weight")}</span>
              </div>
              <ol className="mt-1.5 space-y-1">
                {entries.map((set, setIndex) => <li key={setIndex} className="grid min-h-9 grid-cols-[0.6fr_1fr_1fr] items-center gap-2 bg-exercise-row px-3 py-2 text-xs tabular-nums">
                  <span className="font-semibold text-accent">{setIndex + 1}</span><span>{set.reps}{timed ? " sec" : ""}</span><span className={set.isBodyweight || Number(set.weight) > 0 ? "" : "text-muted"}>{set.isBodyweight || Number(set.weight) > 0 ? exerciseWeightLabel(set) : <><span aria-hidden="true">—</span><span className="sr-only">{t("Not recorded")}</span></>}</span>
                </li>)}
              </ol>
              {item.notes?.trim() && <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-xs text-muted">{item.notes}</p>}
              {item.restSeconds != null && <p className="mt-2 text-xs text-muted">{item.restSeconds}s rest</p>}
            </section>;
          }

          return (
            <section key={item.id} className="bg-activity-card p-3.5">
              <ExerciseRow name={item.exerciseName} sets={item.setEntries?.length || item.sets} />
              {item.setEntries?.length ? (
                <ol className="mt-2 grid gap-1">
                  {item.setEntries.map((set, setIndex) => (
                    <li key={setIndex} className="flex min-h-9 items-center gap-2 bg-exercise-row px-2 py-1.5 text-xs">
                      <span className="grid size-6 shrink-0 place-items-center font-semibold tabular-nums">
                        <span className="sr-only">Set </span>{setIndex + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        {set.reps} {amount}
                        {(set.isBodyweight || set.weight != null) && <span className="text-muted"> · {exerciseWeightLabel(set)}</span>}
                      </span>
                      {selected.status !== "PENDING" && <span className={set.isCompleted ? "text-accent" : "text-muted"}>{set.isCompleted ? "Done" : "Unchecked"}</span>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  {item.sets} × {item.reps} {amount}
                  {(item.isBodyweight || item.weight != null) && <> · {exerciseWeightLabel(item)}</>}
                </p>
              )}
              {item.notes?.trim() && <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-xs text-muted">{item.notes}</p>}
              {item.restSeconds != null && <p className="mt-2 text-xs text-muted">{item.restSeconds}s rest</p>}
            </section>
          );
        })}
        {selected.comments && <div><h3 className="text-xs font-semibold text-muted">SESSION NOTES</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{selected.comments}</p></div>}
        <Feedback error={pageError} />
        {!showWorkoutSaved && selected.status === "PENDING" && <div className="grid grid-cols-2 gap-2.5">
          <Button className="min-h-11 justify-center px-2 text-xs" variant="outline" disabled={loading} onClick={() => openSessionAction(selected, "edit")}><Pencil size={15} aria-hidden="true" />{t('Edit schedule')}</Button>
          <Button className="min-h-11 justify-center px-2 text-xs" disabled={loading || selected.workoutExercises.some(item => !item.exerciseId)} onClick={() => startScheduledWorkout(selected)}><Play size={15} fill="currentColor" aria-hidden="true" />{t('Start workout')}</Button>
        </div>}
        {!showWorkoutSaved && (
        <details className="rounded-xl border border-line">
          <summary tabIndex={0} className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            <MoreHorizontal size={18} aria-hidden="true" />More actions
          </summary>
          <div className="grid gap-1 border-t border-line p-1.5 [&_button]:justify-start">
            <Button variant="ghost" disabled={loading || ((selected.activityType ?? "GYM") === "GYM" && !selected.workoutExercises.length)} onClick={() => openSessionAction(selected, "routine")}><Bookmark size={16} />{t('Save as routine')}</Button>
            <Button variant="ghost" disabled={loading} onClick={() => openSessionAction(selected, "schedule")}><CalendarPlus size={16} />{t('Schedule again')}</Button>
            {selected.status !== "PENDING" && <Button variant="ghost" disabled={loading} onClick={() => openSessionAction(selected, "edit")}><Pencil size={16} />{t('Edit session')}</Button>}
            <Button variant="ghost" disabled={loading} onClick={() => void remove(selected)}><Trash2 size={16} />{t('Delete')}</Button>
          </div>
        </details>
        )}
        </div>
        <div className={`grid gap-2.5 ${showWorkoutSaved ? "shrink-0 bg-canvas pt-3 pb-[max(12px,env(safe-area-inset-bottom))]" : "mt-5 border-t border-line pt-4"} ${selected.status === "COMPLETED" ? "grid-cols-2" : ""}`}>
          {showWorkoutSaved && <Button className="col-span-full min-h-12 w-full justify-center" variant="outline" type="button" disabled={loading} onClick={() => openSessionAction(selected, "edit")}>{selected.status === "PENDING" ? t("Edit schedule") : t("Edit workout")}</Button>}
          {selected.status === "COMPLETED" && <ShareActivity activity={selected} showIcon={!showWorkoutSaved} buttonClassName="inline-flex min-h-12 w-full items-center justify-center gap-2 bg-surface px-3 text-sm font-semibold text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50" text={[selected.title, `${activityLabel(selected.activityType)} · ${prettyDate(selected.scheduledAt)} · Completed`, ...(selected.distanceKm == null ? [] : [`Distance: ${selected.distanceKm} km`]), ...(selected.durationSeconds == null ? [] : [`Duration: ${Math.floor(selected.durationSeconds / 60)}m ${selected.durationSeconds % 60}s`]), ...selected.workoutExercises.map((item) => `${item.exerciseName}: ${item.sets} × ${item.reps} ${item.measurementType === "TIME" ? "sec" : "reps"} · ${exerciseWeightLabel(item)}`), "Logged with Laurdo"].join("\n")} />}
          <Button className="min-h-11 w-full justify-center" onClick={() => {
            if (showWorkoutSaved && !locationState?.actionFrom?.split("?")[0].endsWith("/scheduled")) {
              navigate(trainingPath(selected.activityType ?? "GYM", "scheduled"), { replace: true });
            } else closeWorkoutReview();
          }}>{showWorkoutSaved ? t("Go to Schedule") : "Done"}</Button>
        </div>
      </div>}
    </Dialog>
  </div>;
};
