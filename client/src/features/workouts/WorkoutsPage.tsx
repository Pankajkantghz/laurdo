import { Link } from "react-router-dom";
import { exerciseWeightLabel } from "../../lib/exercise-weight";
import { notify } from "../../lib/notifications";
import { useDataRevision } from "../../lib/data-sync";
import { activityTypes, activityLabel, type ActivityType } from "../../lib/activity-types";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { SortControl } from "../../components/common/SortControl";
import { ShareActivity } from "../sharing/ShareActivity";
import { usePagination } from "../../lib/use-pagination";
import { workoutPrograms, type WorkoutProgram } from "./programs/workout-programs";
import { scheduledSession } from "./programs/program-day";
import { WorkoutDiscover, resolveQuickStartExercises, type QuickWorkoutSplit } from "./WorkoutDiscover";
import { WorkoutPrograms } from "./programs/WorkoutPrograms";
import { SavedWorkouts, type WorkoutTemplate } from "./routines/SavedWorkouts";
import { RoutineEditor } from "./routines/RoutineEditor";
import { WorkoutCard } from "./WorkoutCard";
import { ActivityIntro } from "./ActivityIntro";
import { ProfileButton } from "../auth/ProfileButton";
import { useLanguage } from "../../lib/language";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, X, CalendarDays, CalendarPlus, Bookmark, Layers3, Check, CirclePlus, Pencil, Play, Plus, Search, Copy, Trash2, ChevronLeft, ChevronRight, MoreHorizontal, Utensils } from "lucide-react";
import { Field } from "../../components/common/Field";
import { Feedback } from "../../components/common/Feedback";
import { Card, CardContent } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { WorkoutForm, type ExerciseOption, type WorkoutInput, type WorkoutSetInput } from "./WorkoutForm";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";

export type Workout = { id: string; title: string; scheduledAt: string; status: string; wasScheduled?: boolean; hasRoute?: boolean; comments?: string | null; activityType?: ActivityType; distanceKm?: number | null; durationSeconds?: number | null; workoutExercises: { id: string; exerciseId: string | null; exerciseName: string; isCompleted?: boolean; sets: number; reps: number; measurementType?: "REPS" | "TIME"; weight: number | string | null; isBodyweight?: boolean; setEntries?: WorkoutSetInput[] | null; restSeconds?: number | null; notes?: string | null }[] };
const workoutSetCount = (workout: Workout) => workout.workoutExercises.reduce((total, item) => total + (item.setEntries?.length || item.sets), 0);
type WorkoutFlowHistory = { kind: "new" | "quick" | "routine" | "schedule"; draftId?: string; quickStartSplit?: QuickWorkoutSplit | WorkoutTemplate; routine?: WorkoutTemplate; scheduledWorkout?: Workout; exercisePicker?: boolean };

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

export const WorkoutsPage = ({ openLogRequest = false, onLogOpened }: { openLogRequest?: boolean; onLogOpened?: () => void }) => {
  const { api, user } = useApi();
  const { t } = useLanguage();
  const dataRevision = useDataRevision();
  const requestId = useRef(0);
  const directWorkout = useRef(false);
  const previousWorkflow = useRef(false);
  const handledLogChooser = useRef("");
  const navigate = useNavigate();
  const location = useLocation();
  const { sport: sportPath, view: viewPath } = useParams();
  const locationState = location.state as { workoutFlow?: WorkoutFlowHistory; logChooser?: boolean; fromLog?: boolean; logProgram?: WorkoutProgram; startScheduledId?: string } | null;
  const workoutFlow = locationState?.workoutFlow;
  const workoutDraftKey = user && workoutFlow && workoutFlow.kind !== "routine" && !workoutFlow.scheduledWorkout
    ? `laurdo:workout-draft:${user.id}:${location.pathname}:${workoutFlow.draftId ?? `${workoutFlow.kind}:${workoutFlow.quickStartSplit?.id ?? "new"}`}`
    : undefined;
  const clearWorkoutDraft = () => {
    if (!workoutDraftKey) return;
    try {
      window.sessionStorage.removeItem(workoutDraftKey);
      window.sessionStorage.removeItem(`${workoutDraftKey}:selection`);
    } catch { /* Storage is optional. */ }
  };
  const fromLogFlow = Boolean(locationState?.logChooser || locationState?.fromLog);
  const [routeSearch] = useSearchParams();
  const sportId = sportPath?.toUpperCase();
  const sport = sportId && activityTypes.some(item => item.id === sportId) ? sportId : "all";
  const view = ["scheduled", "saved", "programs"].includes(viewPath ?? "") ? viewPath! : "completed";
  const discoverView = viewPath === "discover";
  const programId = routeSearch.get("program") ?? undefined;
  const programView = view === "programs";
  const logPrograms = programView && Boolean(locationState?.fromLog);
  const logScheduledView = view === "scheduled" && Boolean(locationState?.fromLog);
  const suggestedProgramView = programView && sport === "GYM" && workoutPrograms.some(program => program.id === programId);
  const savedView = view === "saved";
  const status = view === "scheduled" ? "PENDING" : "COMPLETED";
  const goToView = (nextSport: string, nextView: string) => {
    const sportSlug = nextSport === "all" ? "all" : nextSport.toLowerCase();
    navigate(nextView === "discover" ? "/workouts/gym/discover" : nextSport === "all" && nextView === "completed" ? "/workouts" : `/workouts/${sportSlug}${nextView === "completed" ? "" : `/${nextView}`}`);
  };
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState("");
  const [showAllMissed, setShowAllMissed] = useState(false);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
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
  const [editingReview, setEditingReview] = useState(false);
  const [startingScheduledWorkout, setStartingScheduledWorkout] = useState(false);
  const [workoutToDelete, setWorkoutToDelete] = useState<Workout | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [routineEditor, setRoutineEditor] = useState<WorkoutTemplate | "new" | null>(null);
  const [routineSource, setRoutineSource] = useState<Workout | null>(null);
  const [routineName, setRoutineName] = useState("");
  const [routineError, setRoutineError] = useState<string | null>(null);
  const beginSaveRoutine = (workout: Workout) => { setSelected(null); setRoutineName(workout.title); setRoutineSource(workout); setRoutineError(null); };
  const [selected, setSelectedWorkout] = useState<Workout | null>(null);
  const [showWorkoutSaved, setShowWorkoutSaved] = useState(false);
  const [reviewReturnTo, setReviewReturnTo] = useState<"home" | "scheduled" | null>(null);
  const setSelected = (workout: Workout | null, justFinished = false) => {
    setSelectedWorkout(workout);
    setShowWorkoutSaved(justFinished);
  };
  const closeWorkoutReview = () => {
    setSelected(null);
    if (!reviewReturnTo) return;
    setReviewReturnTo(null);
    if (reviewReturnTo === "scheduled" && fromLogFlow) {
      navigate("/workouts/gym/scheduled", { replace: true, state: { fromLog: true, scheduleList: true } });
    } else {
      navigate(reviewReturnTo === "scheduled" ? "/workouts/gym/scheduled" : "/", { replace: true });
    }
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const isMobile = () => window.matchMedia("(max-width: 767px)").matches;
  useEffect(() => {
    const routeState = location.state as { logChooser?: boolean } | null;
    if (!openLogRequest && !routeState?.logChooser) {
      if (handledLogChooser.current && handledLogChooser.current !== location.key) handledLogChooser.current = "";
      return;
    }
    if (handledLogChooser.current === location.key) return;
    handledLogChooser.current = location.key;
    directWorkout.current = false;
    setReusing(null); setEditing(null); setQuickStartSplit(null); setSelected(null); setError(null); setActivityQuery(""); setShowMoreActivities(false); setQuickLog(true); setSelectedLogActivity(null); setChoosingActivity(true); setOpen(true);
    if (openLogRequest) onLogOpened?.();
  }, [openLogRequest, onLogOpened, location.key]);

  useEffect(() => {
    const flow = workoutFlow;
    if (!flow) {
      if (previousWorkflow.current) {
        previousWorkflow.current = false;
        directWorkout.current = false;
        setOpen(false);
        setChoosingActivity(false);
        setSelectedLogActivity(null);
        setQuickStartSplit(null);
        setEditing(null);
        setReusing(null);
        setRoutineEditor(null);
      }
      return;
    }

    previousWorkflow.current = true;
    directWorkout.current = true;
    setError(null);
    setChoosingActivity(false);
    setSelectedLogActivity(flow.scheduledWorkout?.activityType ?? "GYM");
    setQuickLog(flow.kind !== "schedule");
    setEditingReview(false);
    setEditing(null);
    setReusing(current => {
      const source = flow.scheduledWorkout ?? null;
      return current && source && current.id === source.id ? current : source;
    });
    setSelected(null);

    if (flow.kind === "routine") {
      setOpen(false);
      setQuickStartSplit(null);
      setRoutineEditor(current => {
        const next = flow.routine ?? "new";
        return current !== "new" && next !== "new" && current?.id === next.id ? current : current === next ? current : next;
      });
      return;
    }

    setRoutineEditor(null);
    setQuickStartSplit(current => {
      const next = flow.kind === "quick" ? flow.quickStartSplit ?? null : null;
      return current && next && current.id === next.id ? current : current === next ? current : next;
    });
    setOpen(true);
  }, [location.key]);

  const updateWorkflowHistory = (flow: WorkoutFlowHistory) => {
    navigate(`${location.pathname}${location.search}`, { state: { ...locationState, workoutFlow: flow } });
  };
  const setExercisePickerHistory = (isOpen: boolean) => {
    if (!workoutFlow || editing) return;
    if (isOpen && !workoutFlow.exercisePicker) {
      updateWorkflowHistory({ ...workoutFlow, exercisePicker: true });
    } else if (!isOpen && workoutFlow.exercisePicker) {
      navigate(-1);
    }
  };

  const load = useCallback(async (throwOnError = false) => {
    const currentRequest = ++requestId.current;
    setLoading(true); setPageError(null);
    try {
      const [plans, catalog] = await Promise.all([
        api.request<{ data: Workout[] }>(`/workouts?status=${status}`),
        api.request<{ data: ExerciseOption[] }>("/exercises"),
      ]);
      if (currentRequest === requestId.current) { setWorkouts(plans.data); setExercises(catalog.data); }
    } catch (err) { if (currentRequest === requestId.current) setPageError(err instanceof Error ? err.message : "Could not load workouts"); if (throwOnError) throw err; }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [api, status]);
  useEffect(() => { void load(); }, [load, dataRevision]);

  const saveWorkout = async (value: WorkoutInput) => {
    setLoading(true); setError(null);
    try {
      const path = editing ? `/workouts/${editing.id}` : "/workouts";
      const result = await api.request<{ data: Workout }>(path, { method: editing ? "PATCH" : "POST", body: JSON.stringify(value) });
      clearWorkoutDraft();
      if (result.data.status === "PENDING") {
        closeLogDialog();
        setSelected(result.data, true);
        setReviewReturnTo(fromLogFlow || !editing || reviewReturnTo === "scheduled" ? "scheduled" : null);
        return;
      }
      if (startingScheduledWorkout && result.data.status === "COMPLETED") {
        closeLogDialog();
        setSelected(result.data, true);
        setReviewReturnTo(fromLogFlow ? "home" : "scheduled");
        return;
      }
      const justFinished = !editing && selectedLogActivity === "GYM" && result.data.status === "COMPLETED";
      if (!editing && fromLogFlow && result.data.status === "COMPLETED" && selectedLogActivity === "GYM") {
        closeLogDialog();
        setSelected(result.data, true);
        setReviewReturnTo("home");
        return;
      }
      if (!editing && fromLogFlow && result.data.status === "COMPLETED") {
        closeLogDialog();
        setSelected(null);
        notify.success("Activity saved.");
        navigate("/", { replace: true });
        return;
      }
      if (justFinished) {
        closeLogDialog();
        setSelected(result.data, true);
        setReviewReturnTo("home");
        return;
      }
      notify.success(value.status === "COMPLETED" ? "Activity saved. Progress has been updated." : value.status === "CANCELLED" ? "Cancelled activity saved." : `Workout scheduled for ${prettyDate(result.data.scheduledAt)}.`);
      closeLogDialog();
      setSelected(result.data, editingReview);
      if (!editingReview) {
        goToView(result.data.activityType ?? "GYM", "completed");
      }
      if (result.data.status === status) await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save workout"); }
    finally { setLoading(false); }
  };

  const saveRoutine = async (workout: Workout) => {
    if (!routineName.trim()) { setRoutineError("Enter a routine name."); return; }
    if (workout.workoutExercises.some(item => !item.exerciseId)) { setRoutineError("Replace deleted exercises in the workout before saving a routine."); return; }
    setLoading(true); setPageError(null);
    try {
      await api.request("/workouts/templates", { method: "POST", body: JSON.stringify({ activityType: workout.activityType ?? "GYM", title: routineName.trim(), comments: workout.comments ?? "", exercises: workout.workoutExercises.map(item => ({ exerciseId: item.exerciseId, sets: item.sets, reps: item.reps, measurementType: item.measurementType ?? "REPS", weight: item.weight == null ? null : Number(item.weight), isBodyweight: item.isBodyweight ?? false, setEntries: item.setEntries ?? undefined, restSeconds: item.restSeconds, notes: item.notes })) }) });
      setSelected(null); setRoutineSource(null); setSearch(""); goToView(workout.activityType ?? "GYM", "saved"); notify.success((workout.activityType ?? "GYM") === "GYM" ? "Routine saved. Start it from Saved routines." : "Routine saved.");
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

  const startEdit = (workout: Workout, fromReview = false) => {
    setEditingReview(fromReview);
    setStartingScheduledWorkout(false);
    setQuickStartSplit(null); setReusing(null); setEditing(workout); setSelected(null); setError(null); setChoosingActivity(false); setSelectedLogActivity(null); setOpen(true);
  };
  const rescheduleWorkout = (workout: Workout) => {
    const nextDate = new Date(workout.scheduledAt);
    const now = new Date();
    do { nextDate.setDate(nextDate.getDate() + 1); } while (nextDate.getTime() <= now.getTime());
    startEdit({ ...workout, scheduledAt: nextDate.toISOString() });
  };
  const startScheduledWorkout = (workout: Workout) => {
    if (workout.workoutExercises.some(item => !item.exerciseId)) {
      setPageError("Replace deleted exercises before starting this workout.");
      return;
    }
    const begin = () => {
      directWorkout.current = true;
      setStartingScheduledWorkout(true);
      setEditingReview(false); setQuickStartSplit(null); setReusing(null); setEditing(workout); setSelected(null); setError(null); setChoosingActivity(false); setSelectedLogActivity("GYM"); setQuickLog(true); setOpen(true);
    };
    if (!workout.activityType || workout.activityType === "GYM") playWorkoutIntro(begin);
    else begin();
  };
  const handledScheduledStart = useRef("");
  useEffect(() => {
    const id = locationState?.startScheduledId;
    if (!id || handledScheduledStart.current === location.key) return;
    const workout = workouts.find(item => item.id === id);
    if (!workout) return;
    handledScheduledStart.current = location.key;
    startScheduledWorkout(workout);
  }, [location.key, locationState?.startScheduledId, workouts]);
  const reuseWorkout = (workout: Workout) => {
    if (workout.workoutExercises.some((item) => !item.exerciseId)) {
      setPageError("This workout contains a deleted exercise. Edit it and replace the missing exercise before using it again.");
      return;
    }
    if (logPrograms || discoverView) {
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
        status: workoutFlow?.kind === "schedule" ? "PENDING" : quickLog ? "COMPLETED" : status,
        title: quickStartSplit ? `${quickStartSplit.title} workout` : "",
        ...(quickStartSplit ? { exercises: resolveQuickStartExercises(quickStartSplit, splitCatalog ?? []) } : {}),
      };
    }
    return {
      activityType: source.activityType ?? "GYM",
      wasScheduled: Boolean(source.wasScheduled),
      distanceKm: reusing ? null : source.distanceKm,
      title: source.title,
      scheduledAt: startingScheduledWorkout || reusing ? new Date().toISOString() : source.scheduledAt,
      durationSeconds: startingScheduledWorkout || reusing ? null : source.durationSeconds,
      comments: source.comments ?? "",
      status: startingScheduledWorkout ? "COMPLETED" : reusing ? "PENDING" : source.status,
      exercises: source.workoutExercises.filter((exercise) => exercise.exerciseId).map((exercise) => ({
        exerciseId: exercise.exerciseId!, isCompleted: reusing || startingScheduledWorkout ? false : exercise.isCompleted, sets: exercise.sets, reps: exercise.reps, measurementType: exercise.measurementType ?? "REPS", weight: exercise.weight == null ? null : Number(exercise.weight), isBodyweight: exercise.isBodyweight ?? false, setEntries: reusing || startingScheduledWorkout ? exercise.setEntries?.map(set => ({ ...set, isCompleted: false })) : exercise.setEntries ?? undefined, restSeconds: exercise.restSeconds ?? undefined, notes: exercise.notes,
      })),
    };
  }, [editing, reusing, startingScheduledWorkout, sport, quickLog, selectedLogActivity, status, quickStartSplit, splitCatalog, workoutFlow?.kind]);
  const scheduling = !choosingActivity && initial.status === "PENDING";
  const compactDialog = choosingActivity || selectedLogActivity === "GYM" || editingReview || scheduling;

  const complete = async (workout: Workout) => {
    setLoading(true); setPageError(null);
    try {
      await api.request(`/workouts/${workout.id}`, { method: "PATCH", body: JSON.stringify({ status: "COMPLETED" }) });
      setSelected(null); notify.success("Session complete. Your progress has been updated."); goToView(sport, "completed");
      if (status === "COMPLETED") await load();
    } catch (err) { setPageError(err instanceof Error ? err.message : "Could not complete workout"); }
    finally { setLoading(false); }
  };
  const filtered = workouts.filter((workout) => (sport === "all" || (workout.activityType ?? "GYM") === sport) && (logScheduledView || workout.title.toLowerCase().includes(search.toLowerCase()))).sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : sort === "duration" ? (b.durationSeconds ?? -1) - (a.durationSeconds ?? -1) : sort === "sets" ? b.workoutExercises.reduce((sum, item) => sum + item.sets, 0) - a.workoutExercises.reduce((sum, item) => sum + item.sets, 0) : sort === "newest" ? b.scheduledAt.localeCompare(a.scheduledAt) : a.scheduledAt.localeCompare(b.scheduledAt));
  const pagination = usePagination(filtered, 6, `${status}:${search}:${sort}:${sport}`);
  const nowTimestamp = Date.now();
  const upcomingSessions = logScheduledView ? filtered.filter(workout => new Date(workout.scheduledAt).getTime() >= nowTimestamp).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)) : [];
  const upcomingSeven = upcomingSessions.slice(0, 7);
  const missedSessions = logScheduledView ? filtered.filter(workout => new Date(workout.scheduledAt).getTime() < nowTimestamp).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)) : [];
  const visibleMissed = showAllMissed ? missedSessions : missedSessions.slice(0, 7);
  const pageItems = pagination.items.slice((pagination.page - 1) * 6, pagination.page * 6);
  const visible = logScheduledView ? upcomingSeven : pageItems;
  const pageNumbers: (number | "ellipsis")[] = pagination.totalPages <= 5
    ? Array.from({ length: pagination.totalPages }, (_, index) => index + 1)
    : pagination.page <= 3
      ? [1, 2, 3, 4, "ellipsis", pagination.totalPages]
      : pagination.page >= pagination.totalPages - 2
        ? [1, "ellipsis", pagination.totalPages - 3, pagination.totalPages - 2, pagination.totalPages - 1, pagination.totalPages]
        : [1, "ellipsis", pagination.page - 1, pagination.page, pagination.page + 1, "ellipsis", pagination.totalPages];
  const scheduledCard = (workout: Workout, missed = false) => <WorkoutCard key={workout.id} workout={workout} exercisesCatalog={exercises} busy={loading} compact missed={missed} view={() => setSelected(workout)} start={() => startScheduledWorkout(workout)} edit={() => missed ? rescheduleWorkout(workout) : startEdit(workout)} reuse={() => reuseWorkout(workout)} save={() => beginSaveRoutine(workout)} complete={() => void complete(workout)} remove={() => remove(workout)} />;
  const createNew = () => {
    directWorkout.current = false;
    setStartingScheduledWorkout(false);
    const quick = status === "COMPLETED";
    setQuickStartSplit(null); setQuickLog(quick); setReusing(null); setEditing(null); setSelectedLogActivity(null); setChoosingActivity(quick && isMobile()); setError(null); setOpen(true);
  };
  const startWorkout = () => {
    playWorkoutIntro(() => updateWorkflowHistory({ kind: "new", draftId: createWorkoutDraftId() }));
  };
  const startQuickWorkout = (split: QuickWorkoutSplit | WorkoutTemplate) => {
    const begin = () => updateWorkflowHistory({ kind: "quick", quickStartSplit: split, draftId: createWorkoutDraftId() });
    if (!("activityType" in split) || !split.activityType || split.activityType === "GYM") playWorkoutIntro(begin);
    else begin();
  };
  const openRoutineEditor = (routine?: WorkoutTemplate) => {
    updateWorkflowHistory({ kind: "routine", ...(routine ? { routine } : {}) });
  };
  const closeRoutineEditor = () => {
    if (workoutFlow?.kind === "routine") navigate(-1);
    else setRoutineEditor(null);
  };
  const closeLogDialog = () => { setEditingReview(false); setStartingScheduledWorkout(false); setOpen(false); setChoosingActivity(false); setSelectedLogActivity(null); setEditing(null); setReusing(null); setQuickStartSplit(null); setError(null); };
  const cancelWorkoutEdit = () => {
    if (editingReview && editing) {
      setSelected(editing, true);
      closeLogDialog();
      return;
    }
    clearWorkoutDraft();
    if (workoutFlow || locationState?.logChooser) { navigate(-1); return; }
    closeLogDialog();
  };
  const handleLogDialogChange = (value: boolean) => {
    if (!value && !directWorkout.current && quickLog && isMobile() && selectedLogActivity && !editing && !reusing) {
      setSelectedLogActivity(null); setChoosingActivity(true); setError(null); return;
    }
    if (value) setOpen(true); else cancelWorkoutEdit();
  };
  const openChosenActivity = (activity: ActivityType) => {
    setIntroActivity(null);
    if (activity === "RUN" && locationState?.logChooser) {
      closeLogDialog();
      navigate("/running");
      return;
    }
    if (activity === "GYM") {
      closeLogDialog();
      setSearch("");
      navigate("/workouts/gym/discover", { state: { fromLog: true } });
      return;
    }
    setSelectedLogActivity(activity);
    setChoosingActivity(false);
    setError(null);
  };
  return <div className={`workouts-page grid min-w-0 gap-5 ${discoverView ? "mx-auto w-full max-w-[440px] max-md:px-1 max-md:pt-1" : ""} [&_button:not(:disabled)]:cursor-pointer [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-moss [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-[.45]`}>
    {introActivity && <ActivityIntro activity={introActivity} onComplete={() => {
      const action = introAction.current;
      introAction.current = null;
      if (action) { setIntroActivity(null); action(); }
      else openChosenActivity(introActivity);
    }} />}
    {logScheduledView && <header className="flex items-center gap-2">
      <button type="button" onClick={() => navigate(-1)} aria-label={t("Back to workout")} className="grid size-[46px] shrink-0 place-items-center border border-ink text-ink hover:bg-soft"><ArrowLeft size={21} aria-hidden="true" /></button><h1 className="text-xl font-semibold tracking-tight">{t('Scheduled workouts')}</h1>
    </header>}
    {discoverView ? <>
      <header className="mb-0.5 flex items-center gap-3">
        {fromLogFlow && <button type="button" onClick={() => navigate(-1)} aria-label={t("Back to activity selection")} className="grid size-[46px] shrink-0 place-items-center border border-ink text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent"><ArrowLeft size={21} aria-hidden="true" /></button>}
        <h1 className="flex-1 text-2xl font-bold leading-tight tracking-tight">{t('Workout')}</h1>
        {fromLogFlow && <ProfileButton />}
      </header>
    <Feedback error={pageError} />
    <WorkoutDiscover onStart={startWorkout} onQuickStart={startQuickWorkout} onStartRoutine={startQuickWorkout}
      onPrograms={() => {
        setSearch("");
        navigate("/workouts/gym/programs", { state: { fromLog: true } });
      }}
      onSchedule={routine => routine ? reuseWorkout(scheduledSession(routine, exercises)) : navigate("/workouts/gym/scheduled", { state: { fromLog: true, scheduleList: true } })}
      onCreateRoutine={() => openRoutineEditor()} onEditRoutine={routine => openRoutineEditor(routine)} exercises={exercises} />
    {routineEditor && <RoutineEditor exercises={exercises} activityType="GYM" activityTypeLocked routine={routineEditor === "new" ? undefined : routineEditor} onClose={closeRoutineEditor} onStart={startQuickWorkout} exercisePickerOpen={workoutFlow?.kind === "routine" ? Boolean(workoutFlow.exercisePicker) : undefined} onExercisePickerOpenChange={setExercisePickerHistory} />}
    </> : <>
    {logPrograms && !locationState?.logProgram && <header className="flex items-center gap-2">
      <button type="button" onClick={() => navigate(-1)} aria-label={t("Back to workout")} className="-ml-2 grid size-11 place-items-center rounded-lg hover:bg-soft"><ArrowLeft size={21} /></button>
      <h1 className="text-2xl font-semibold tracking-tight">{t('Programs')}</h1>
    </header>}
    {!suggestedProgramView && !logPrograms && !logScheduledView && <>
    <section className="training-filters grid gap-3.5" aria-label={t("Training filters")}>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 md:flex md:flex-wrap md:items-center md:justify-between md:gap-6"><div className="contents md:block"><h1 className="col-start-1 row-start-1 mt-0 text-[28px] font-bold leading-tight tracking-tight md:mt-2.5">{t('Training')}</h1><p className="col-span-2 row-start-2 mt-0 text-xs leading-relaxed text-muted md:mt-2.25 md:text-[13px]">{t('Log and review every session.')}</p></div>{sport === "RUN" && !savedView && !programView && <Link to="/run-tracker" state={{ startRun: true }} className="col-span-2 inline-flex min-h-11 items-center justify-center bg-action px-4 text-sm font-bold text-on-bright hover:bg-action-hover md:order-last">Start run</Link>}<Button className="col-start-2 row-start-1 inline-flex min-h-10.5 shrink-0 items-center gap-2 self-center whitespace-nowrap rounded-none px-3 text-xs font-semibold md:min-h-11 md:px-4" onClick={createNew}>{status === "PENDING" && !savedView && !programView ? <CalendarPlus size={17} /> : <Plus size={17} />}{status === "PENDING" && !savedView && !programView ? "Schedule" : "Log"} {sport === "all" ? "activity" : sport === "GYM" ? "workout" : activityLabel(sport).toLowerCase()}</Button></header>
      <div className="flex min-w-0 snap-x snap-proximity flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden" aria-label={t("Filter by activity type")}>
        {[{ id: "all", label: "All" }, ...activityTypes].map(filter => {
          const selected = sport === (filter.id === "all" ? "all" : filter.id);
          return <button key={filter.id} type="button" aria-pressed={selected} onClick={() => { goToView(filter.id === "all" ? "all" : filter.id, view); setSort("newest"); setSearch(""); setPageError(null); }} className={`inline-flex min-h-10.5 shrink-0 snap-start items-center justify-center gap-2 border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-md:border-0 ${selected ? "border-accent bg-action text-on-bright" : "border-line bg-surface text-muted hover:bg-soft hover:text-ink"}`}><span className="max-md:hidden [&>svg]:block [&>svg]:shrink-0">{filter.id === "all" ? <Layers3 size={15} aria-hidden="true" /> : <ActivityTypeIcon type={filter.id} size={15} />}</span>{filter.label}</button>;
        })}
      </div>
      <div className="grid gap-3">
        <div className="grid grid-cols-4 gap-1 border border-line bg-surface p-1 max-md:border-0 max-md:bg-soft max-md:[&_button]:min-h-10 max-md:[&_button]:flex-row max-md:[&_button]:text-xs max-md:[&_button>svg]:hidden max-md:[&_button[aria-pressed=true]]:bg-action max-md:[&_button[aria-pressed=true]]:text-on-bright max-md:[&_button[aria-pressed=true]]:before:content-['✓']" role="group" aria-label={`${(sport === "all" ? "All activities" : activityLabel(sport))} views`}>
          {[{ id: "COMPLETED", label: "Completed", icon: <Check size={15} aria-hidden="true" /> }, { id: "PENDING", label: "Scheduled", icon: <CalendarDays size={15} aria-hidden="true" /> }].map(item => <button className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] text-muted transition-colors hover:text-ink aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" type="button" key={item.id} aria-pressed={!savedView && !programView && status === item.id} onClick={() => { goToView(sport, item.id === "PENDING" ? "scheduled" : "completed"); }}>{item.icon}<span>{t(item.label)}</span></button>)}
          <button className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] text-muted transition-colors hover:text-ink aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" type="button" aria-label={t("Saved routines")} aria-pressed={savedView} onClick={() => { goToView(sport, "saved"); }}><Bookmark size={15} aria-hidden="true" /><span>{t('Saved')}</span></button>
          <button className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] text-muted transition-colors hover:text-ink aria-pressed:bg-accent-soft aria-pressed:font-semibold aria-pressed:text-accent" type="button" aria-label={t("Recommended programs")} aria-pressed={programView} onClick={() => { goToView(sport, "programs"); setSearch(""); }}><Layers3 size={15} aria-hidden="true" /><span>{t('Programs')}</span></button>
        </div>
        <div className={`grid min-w-0 ${savedView || programView ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_minmax(0,.85fr)]"} items-center gap-2 md:flex md:justify-between md:gap-4`}><label className="flex min-h-11 w-full min-w-0 max-w-75 items-center gap-2.5 rounded-lg border border-line bg-transparent px-3 text-muted focus-within:border-moss focus-within:outline-2 focus-within:outline-accent-soft md:px-3.5"><Search size={16} aria-hidden="true" /><input className="w-full min-w-0 bg-transparent text-xs text-ink outline-none placeholder:text-muted" aria-label={`Search ${(sport === "all" ? "All activities" : activityLabel(sport))}`} placeholder={programView ? t("Search programs") : savedView ? t("Search saved workouts") : t("Search sessions")} value={search} onChange={(event) => setSearch(event.target.value)} />{search && <button type="button" className="grid size-7 shrink-0 place-items-center rounded text-muted hover:bg-soft" aria-label={t("Clear search")} onClick={() => setSearch("")}><X size={14} /></button>}</label>{!savedView && !programView && <SortControl className="max-md:w-full max-md:shrink max-md:max-w-none" value={sort} onChange={setSort} label="Sort sessions" options={[{ id: "newest", label: "Newest first" }, { id: "oldest", label: "Earliest first" }, { id: "title", label: "Name A–Z" }, { id: "duration", label: "Longest duration" }, ...(sport === "GYM" ? [{ id: "sets", label: "Most sets" }] : [])]} />}</div>
      </div>
    </section>
    </>}
    {(savedView || programView) && <Feedback error={pageError} />}
    {programView ? <WorkoutPrograms key={`${sport}:${programId ?? ""}:${locationState?.logProgram?.id ?? ""}`}
      initialProgramId={programId} onBackFromSuggestion={suggestedProgramView ? () => navigate("/workouts/gym/discover") : undefined}
      logNavigation={logPrograms ? {
        program: locationState?.logProgram,
        select: program => navigate(location.pathname, { state: { fromLog: true, logProgram: program } }),
        back: () => navigate(-1),
      } : undefined}
      section={sport as ActivityType | "all"} exercises={exercises} schedule={reuseWorkout} startRoutine={startQuickWorkout} search={search} /> : savedView ? <SavedWorkouts onStartRoutine={startQuickWorkout} key={sport} sport={sport as ActivityType | "all"} onSportChange={(next) => goToView(next, "saved")} exercises={exercises} schedule={reuseWorkout} search={search} /> : <>
    {logScheduledView ? <>
      <Feedback error={pageError} loading={loading && !pagination.pageLoading} />
      <section className="grid gap-2.5" aria-labelledby="scheduled-upcoming-heading">
        <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-baseline gap-2"><h2 id="scheduled-upcoming-heading" className="text-sm font-semibold">{t('Upcoming')}</h2><span className="text-[11px] text-muted">{upcomingSessions.length} {upcomingSessions.length === 1 ? "workout" : "workouts"}</span></div><button type="button" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 px-1 text-xs font-semibold text-accent hover:text-accent/80" onClick={createNew}><Plus size={15} aria-hidden="true" />{t('Schedule workout')}</button></div>
        {upcomingSeven.length ? <div className="grid gap-2">{upcomingSeven.map(workout => scheduledCard(workout))}</div> : <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-soft text-muted"><CalendarDays size={19} aria-hidden="true" /></span><div><p className="text-sm font-medium">{t('No upcoming workouts')}</p><p className="mt-1 text-xs text-muted">{t('Schedule a workout and it will appear here.')}</p></div></div>}
      </section>
      {missedSessions.length > 0 && <section className="grid gap-2.5" aria-labelledby="scheduled-missed-heading">
        <div className="flex items-center justify-between gap-3"><h2 id="scheduled-missed-heading" className="text-sm font-semibold">{t('Missed')}</h2><span className="text-[11px] text-muted">{missedSessions.length} {missedSessions.length === 1 ? "workout" : "workouts"}</span></div>
        <div className="grid gap-2">{visibleMissed.map(workout => scheduledCard(workout, true))}</div>
        {missedSessions.length > 7 && <button type="button" className="min-h-10 justify-self-center px-3 text-xs font-semibold text-accent hover:underline" aria-expanded={showAllMissed} onClick={() => setShowAllMissed(value => !value)}>{showAllMissed ? "Show less" : `Show all ${missedSessions.length} missed workouts`}</button>}
      </section>}
    </> : <>
      <Feedback error={pageError} loading={loading && !pagination.pageLoading} />
      {!loading && visible.length > 0 && <div className="mb-3 flex items-center justify-between gap-3 text-[11px] text-muted"><span>Showing {(pagination.page - 1) * 6 + 1}–{(pagination.page - 1) * 6 + visible.length} of {filtered.length} {filtered.length === 1 ? "session" : "sessions"}</span>{filtered.length > 0 && <span className="bg-soft px-2 py-0.5">{sort === "newest" ? "Newest" : sort === "oldest" ? "Oldest" : sort === "title" ? "A–Z" : sort === "sets" ? "Most sets" : "Longest"}</span>}</div>}
      <div className="grid min-w-0 grid-cols-1 gap-3.5">{visible.map((workout) => <WorkoutCard key={workout.id} workout={workout} exercisesCatalog={exercises} busy={loading} view={() => setSelected(workout)} start={() => startScheduledWorkout(workout)} edit={() => startEdit(workout)} reuse={() => reuseWorkout(workout)} save={() => beginSaveRoutine(workout)} complete={() => void complete(workout)} remove={() => remove(workout)} />)}</div>
      {!logScheduledView && pagination.totalPages > 1 && <nav className="mt-2 flex flex-col gap-3 border-t border-line pt-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Session pagination"><span className="text-center text-[11px] text-muted sm:text-left">Page {pagination.page} of {pagination.totalPages}</span><div className="flex items-center justify-center gap-1"><button type="button" className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40" aria-label="Previous page" disabled={pagination.page <= 1 || loading || pagination.pageLoading} onClick={() => void pagination.setPage(pagination.page - 1)}><ChevronLeft size={17} aria-hidden="true" /></button>{pageNumbers.map((pageNumber, index) => pageNumber === "ellipsis" ? <span key={`ellipsis-${index}`} className="grid size-8 place-items-center text-xs text-subtle" aria-hidden="true">…</span> : <button key={pageNumber} type="button" className="grid size-10 shrink-0 place-items-center rounded-lg text-xs font-medium text-muted transition-colors hover:bg-soft hover:text-ink aria-current:bg-accent-soft aria-current:text-accent" aria-label={`Page ${pageNumber}`} aria-current={pagination.page === pageNumber ? "page" : undefined} disabled={loading || pagination.pageLoading} onClick={() => void pagination.setPage(pageNumber)}>{pageNumber}</button>)}<button type="button" className="grid size-10 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-soft hover:text-ink disabled:opacity-40" aria-label="Next page" disabled={pagination.page >= pagination.totalPages || loading || pagination.pageLoading} onClick={() => void pagination.setPage(pagination.page + 1)}><ChevronRight size={17} aria-hidden="true" /></button></div></nav>}
      {!loading && !pageError && !visible.length && <Card className="mt-5 rounded-xl border border-line bg-surface shadow-none"><CardContent className="px-6 py-11 text-center"><CalendarDays className="mx-auto box-content rounded-xl bg-soft p-3 text-muted" size={24} /><h2 className="mt-4 text-lg font-medium tracking-[-.02em]">{search ? t("No matching sessions") : status === "PENDING" ? t("Your next session starts here") : t("No sessions here yet")}</h2><p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted">{search ? t("Try another workout name.") : sport === "GYM" ? t("Build a workout with your exercises, sets, and reps.") : sport === "all" ? t("Log an activity or schedule your next session.") : `Add a ${activityLabel(sport).toLowerCase()} session or schedule your next one.`}</p><Button className="mt-5 min-h-10.5 rounded-lg text-xs" onClick={createNew}><CirclePlus size={17} />{status === "PENDING" ? t("Schedule a session") : t("Log a session")}</Button></CardContent></Card>}
    </>}
    </>}
    </>}
    <Dialog open={Boolean(workoutToDelete)} onOpenChange={value => { if (!value && !loading) { setWorkoutToDelete(null); setDeleteError(null); } }} title={t("Delete workout?")} description={workoutToDelete ? `Delete “${workoutToDelete.title}”? This can’t be undone.` : undefined} popup contentClassName="!mt-4">
      {workoutToDelete && <div className="space-y-4"><div className="rounded-xl border border-line bg-soft px-3.5 py-3"><span className="block break-words text-sm font-semibold">{workoutToDelete.title}</span></div><Feedback error={deleteError} /><div className="grid grid-cols-2 gap-2.5"><Button variant="outline" type="button" disabled={loading} onClick={() => setWorkoutToDelete(null)}>{t('Cancel')}</Button><Button type="button" disabled={loading} onClick={() => void confirmRemove()}>{loading ? t("Deleting…") : t("Delete workout")}</Button></div></div>}
    </Dialog>
    <Dialog open={Boolean(routineSource)} onOpenChange={value => { if (!value && !loading) setRoutineSource(null); }} title={t("Save as routine")} description="Keep this workout as your own reusable session, like Push day or Pull day."><form className="space-y-5" onSubmit={event => { event.preventDefault(); if (routineSource) void saveRoutine(routineSource); }}><Field label={t("Routine name")} value={routineName} onChange={event => setRoutineName(event.target.value)} placeholder="e.g. Push day" required maxLength={200} /><p className="text-xs text-muted">Exercises, sets, reps, weights, rest and notes are copied. The original workout and its progress stay unchanged. Open Saved routines to start or schedule it.</p><Feedback error={routineError} /><Button className="max-md:w-full max-md:justify-center" type="submit" disabled={loading}>{t('Save routine')}</Button></form></Dialog>
    <Dialog open={open} onOpenChange={handleLogDialogChange}
      page={Boolean(editing && !scheduling && (editing.activityType ?? "GYM") === "GYM")}
      compactMobileHeader={compactDialog}
      className={`${compactDialog ? "!bg-canvas" : ""} ${choosingActivity ? "max-md:!pt-[max(24px,env(safe-area-inset-top))]" : "!flex !flex-col !overflow-hidden !pb-0 max-md:!pb-0 [&>div:first-child]:shrink-0"}`}
      title={choosingActivity ? t("Choose an activity") : editing && !scheduling && (editing.activityType ?? "GYM") === "GYM" ? t("Edit workout") : editingReview ? t("Edit workout") : editing ? scheduling ? t("Edit scheduled session") : t("Edit activity")
        : scheduling ? initial.activityType === "GYM" ? t("Schedule workout") : t("Schedule session")
        : quickStartTitle || (selectedLogActivity === "GYM" ? t("New workout") : t("Log activity"))}
      titleClassName={editing || choosingActivity || (selectedLogActivity === "GYM" && !scheduling && !editingReview) ? "!text-2xl !font-bold tracking-tight" : ""}
      headerBackClassName={editing || choosingActivity || (selectedLogActivity === "GYM" && !scheduling && !editingReview) ? "!ml-0 !size-[44px] !rounded-none !border !border-accent !text-accent" : ""}
      contentClassName={`${compactDialog ? "!mt-4" : ""} ${choosingActivity ? "" : "!flex !min-h-0 !flex-1 !flex-col !overflow-hidden"}`}
      description={selectedLogActivity === "GYM" && !scheduling && !editingReview ? undefined : choosingActivity ? t("Pick what you want to track today") : compactDialog ? undefined : t("Choose your activity and record your session.")}>
      {choosingActivity ? <div className="grid gap-2" aria-label={t("Activity types")}>
        <label className="mb-1 flex h-13 items-center gap-3 border border-accent px-4 text-accent">
          <Search size={20} aria-hidden="true" /><input type="search" value={activityQuery} onChange={event => setActivityQuery(event.target.value)} className="w-full min-w-0 bg-transparent text-sm text-ink outline-none" placeholder={t("Search activities")} aria-label={t("Search activities")} />
        </label>
        {activityTypes.filter((activity, index) => (showMoreActivities || activityQuery.trim() || index < 5) && `${activityChoiceDetails[activity.id].title} ${activityChoiceDetails[activity.id].subtitle}`.toLowerCase().includes(activityQuery.trim().toLowerCase())).map(activity => {
          const detail = activityChoiceDetails[activity.id];
          return (
            <button key={activity.id} type="button"
              onClick={() => {
                if (activity.id === "RUN" || activity.id === "GYM") openChosenActivity(activity.id);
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
      </div> : <WorkoutForm onCancel={cancelWorkoutEdit} exercises={exercises} initial={initial} draftKey={workoutDraftKey}
        onSubmit={saveWorkout} submitting={loading} error={error} fullWidthActions
        activityTypeLocked={Boolean(selectedLogActivity) || editingReview}
        scheduleMode={scheduling ? editing ? "edit" : "create" : undefined} showWorkoutTimer={!editing && !editingReview && !scheduling} editLogMode={Boolean(editing && !scheduling)}
        startTimerOnOpen={!scheduling && !editingReview && (Boolean(quickStartSplit) || startingScheduledWorkout || (!editing && selectedLogActivity === "GYM"))}
        exercisePickerOpen={!editing && workoutFlow && workoutFlow.kind !== "routine" ? Boolean(workoutFlow.exercisePicker) : undefined}
        onExercisePickerOpenChange={setExercisePickerHistory}
        submitLabel={startingScheduledWorkout ? "Finish" : editing ? "Save changes" : selectedLogActivity === "GYM" ? "Finish" : "Save activity"}
        scheduledSubmitLabel={editing ? "Save changes" : "Schedule"} />}
    </Dialog>
    <Dialog page={showWorkoutSaved} open={Boolean(selected)} onOpenChange={(value) => { if (!value) closeWorkoutReview(); }} className={showWorkoutSaved ? "!flex !flex-col !overflow-hidden !pb-0 max-md:!pb-0 [&>div:first-child]:shrink-0" : ""} contentClassName={showWorkoutSaved ? "!flex !min-h-0 !flex-1 !flex-col !overflow-hidden" : ""} title={selected?.title ?? "Session"} description={!showWorkoutSaved && selected ? `${activityLabel(selected.activityType)} · ${prettyDate(selected.scheduledAt)}${selected.status === "PENDING" ? ` · ${new Date(selected.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""} · ${selected.status === "PENDING" ? "Scheduled" : selected.status === "COMPLETED" ? "Completed" : "Cancelled"}` : undefined}>
      {selected && <div className={showWorkoutSaved ? "flex min-h-0 flex-1 flex-col" : ""}>
        <div className={showWorkoutSaved ? "min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-5" : "space-y-5"}>
        {showWorkoutSaved && <p className="text-xs text-muted">{t(activityLabel(selected.activityType))} · {prettyDate(selected.scheduledAt)} · {t(selected.status === "PENDING" ? "Scheduled" : "Completed")}</p>}
        {showWorkoutSaved && <div role="status" className="flex items-center gap-3 bg-action px-4 py-5 text-on-bright">
          <span className="grid size-10 shrink-0 place-items-center bg-white text-action">{selected.status === "PENDING" ? <CalendarDays size={20} aria-hidden="true" /> : <Check size={20} strokeWidth={2.5} aria-hidden="true" />}</span>
          <div>
            <p className="text-base font-bold leading-tight">{selected.status === "PENDING" ? t("Workout scheduled") : t("Workout saved")}</p>
            <p className="mt-1 text-xs opacity-90">{selected.status === "PENDING" ? t("Ready for your next session") : t("Your session is complete")}</p>
          </div>
        </div>}
        {showWorkoutSaved && selected.status === "COMPLETED" && <>
          <div className="grid grid-cols-3 gap-2" aria-label="Workout summary">
            {[
              ["Exercises", String(selected.workoutExercises.length)],
              ["Sets", String(workoutSetCount(selected))],
              ["Duration", selected.durationSeconds == null ? "—" : `${Math.floor(selected.durationSeconds / 60)}m ${selected.durationSeconds % 60}s`],
            ].map(([label, value]) => <div key={label} className="min-w-0 bg-surface px-3 py-3.5">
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
        {selected.workoutExercises.map((item, index) => {
          const timed = item.measurementType === "TIME";
          const amount = timed ? "sec" : "reps";

          if (showWorkoutSaved && selected.status === "COMPLETED") {
            const entries = item.setEntries?.length ? item.setEntries : Array.from({ length: item.sets }, () => ({ reps: item.reps, weight: item.weight, isBodyweight: item.isBodyweight }));
            return <section key={item.id} className="bg-surface px-3.5 py-4">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center bg-action text-sm font-bold text-on-bright tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                <div className="min-w-0"><h4 className="text-sm font-semibold leading-tight wrap-anywhere">{item.exerciseName}</h4>
                  <p className="mt-1 text-[11px] text-muted">{entries.length} {entries.length === 1 ? "set" : "sets"}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-[0.6fr_1fr_1fr] gap-2 px-3 text-[11px] text-muted">
                <span>{t("Set")}</span><span>{t(timed ? "Time" : "Reps")}</span><span>{t("Weight")}</span>
              </div>
              <ol className="mt-1.5 space-y-1">
                {entries.map((set, setIndex) => <li key={setIndex} className="grid min-h-9 grid-cols-[0.6fr_1fr_1fr] items-center gap-2 bg-canvas px-3 py-2 text-xs tabular-nums">
                  <span className="font-semibold text-accent">{setIndex + 1}</span><span>{set.reps}{timed ? " sec" : ""}</span><span className={set.isBodyweight || Number(set.weight) > 0 ? "" : "text-muted"}>{set.isBodyweight || Number(set.weight) > 0 ? exerciseWeightLabel(set) : <><span aria-hidden="true">—</span><span className="sr-only">{t("Not recorded")}</span></>}</span>
                </li>)}
              </ol>
              {item.notes?.trim() && <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-xs text-muted">{item.notes}</p>}
              {item.restSeconds != null && <p className="mt-2 text-xs text-muted">{item.restSeconds}s rest</p>}
            </section>;
          }

          return (
            <section key={item.id} className={showWorkoutSaved ? "bg-surface p-3" : "rounded-xl border border-line bg-surface p-3.5"}>
              <h3 className="flex items-baseline gap-2 text-sm font-semibold">
                <span className="shrink-0 tabular-nums text-muted">{index + 1}.</span>
                <span className="min-w-0 wrap-anywhere">{item.exerciseName}</span>
              </h3>
              {item.setEntries?.length ? (
                <ol className="mt-2 divide-y divide-line/70">
                  {item.setEntries.map((set, setIndex) => (
                    <li key={setIndex} className="flex min-h-9 items-center gap-2 py-1.5 text-xs">
                      <span className="grid size-6 shrink-0 place-items-center rounded-md bg-soft font-semibold tabular-nums">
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
          <Button className="min-h-11 justify-center px-2 text-xs" variant="outline" disabled={loading} onClick={() => startEdit(selected, true)}><Pencil size={15} aria-hidden="true" />{t('Edit schedule')}</Button>
          <Button className="min-h-11 justify-center px-2 text-xs" disabled={loading || !selected.workoutExercises.length || selected.workoutExercises.some(item => !item.exerciseId)} onClick={() => startScheduledWorkout(selected)}><Play size={15} fill="currentColor" aria-hidden="true" />{t('Start workout')}</Button>
        </div>}
        {!showWorkoutSaved && (
        <details className="rounded-xl border border-line">
          <summary tabIndex={0} className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
            <MoreHorizontal size={18} aria-hidden="true" />More actions
          </summary>
          <div className="grid gap-1 border-t border-line p-1.5 [&_button]:justify-start">
            <Button variant="ghost" disabled={loading || ((selected.activityType ?? "GYM") === "GYM" && !selected.workoutExercises.length)} onClick={() => beginSaveRoutine(selected)}><Bookmark size={16} />{t('Save as routine')}</Button>
            <Button variant="ghost" disabled={loading} onClick={() => reuseWorkout(selected)}><Copy size={16} />{t('Use again on another day')}</Button>
            {selected.status !== "PENDING" && <Button variant="ghost" disabled={loading} onClick={() => startEdit(selected)}><Pencil size={16} />{t('Edit session')}</Button>}
            <Button variant="ghost" disabled={loading} onClick={() => void remove(selected)}><Trash2 size={16} />{t('Delete')}</Button>
          </div>
        </details>
        )}
        </div>
        <div className={`grid gap-2.5 ${showWorkoutSaved ? "shrink-0 bg-canvas pt-3 pb-[max(12px,env(safe-area-inset-bottom))]" : "mt-5 border-t border-line pt-4"} ${selected.status === "COMPLETED" ? "grid-cols-2" : ""}`}>
          {showWorkoutSaved && <Button className="col-span-full min-h-12 w-full justify-center" variant="outline" type="button" disabled={loading} onClick={() => startEdit(selected, true)}>{selected.status === "PENDING" ? t("Edit schedule") : t("Edit workout")}</Button>}
          {selected.status === "COMPLETED" && <ShareActivity activity={selected} showIcon={!showWorkoutSaved} buttonClassName="inline-flex min-h-12 w-full items-center justify-center gap-2 bg-surface px-3 text-sm font-semibold text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50" text={[selected.title, `${activityLabel(selected.activityType)} · ${prettyDate(selected.scheduledAt)} · Completed`, ...(selected.distanceKm == null ? [] : [`Distance: ${selected.distanceKm} km`]), ...(selected.durationSeconds == null ? [] : [`Duration: ${Math.floor(selected.durationSeconds / 60)}m ${selected.durationSeconds % 60}s`]), ...selected.workoutExercises.map((item) => `${item.exerciseName}: ${item.sets} × ${item.reps} ${item.measurementType === "TIME" ? "sec" : "reps"} · ${exerciseWeightLabel(item)}`), "Logged with Laurdo"].join("\n")} />}
          <Button className="min-h-11 w-full justify-center" variant={selected.status === "PENDING" ? "outline" : "default"} onClick={closeWorkoutReview}>{reviewReturnTo === "scheduled" ? "Go to Schedule" : reviewReturnTo === "home" ? t("Go to Home") : "Done"}</Button>
        </div>
      </div>}
    </Dialog>
  </div>;
};
