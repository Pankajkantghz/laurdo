import { BackButton } from "../../components/common/BackButton";
import { useEffect, useState } from "react";
import { gpsActivityHome, gpsActivityTracker, pathOf, returnFrom } from "../../lib/routes";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Play, Plus, ArrowRight } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { useDataRevision } from "../../lib/data-sync";
import { RunPlanDialog, runPrograms, type PlanChoice } from "./RunPlanDialog";
import { ActivityIntro } from "../workouts/ActivityIntro";
import "./run-theme.css";

type PlannedRun = { id: string; title: string; scheduledAt: string; distanceKm: number | null; activityType?: string };

const walkingDistances = [1, 2, 3, 5];
const runningDistances = [3, 5, 10, 21.1];

export default function RunningHome({ activity = "RUN" }: { activity?: "RUN" | "WALK" }) {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const location = useLocation();
  const navigate = useNavigate();
  const walking = activity === "WALK";
  const name = walking ? "walk" : "run";
  const home = gpsActivityHome(activity);
  const [plans, setPlans] = useState<PlannedRun[] | null>(null);
  const [planError, setPlanError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [choice, setChoice] = useState<PlanChoice>();
  const [pendingRun, setPendingRun] = useState<{ goalKm?: number; plannedWorkoutId?: string; planTitle?: string }>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setPlanError(false);
    api.request<{ data: PlannedRun[] }>("/workouts?status=PENDING", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setPlans(data.filter(w => w.activityType === activity)); })
      .catch(() => { if (!controller.signal.aborted) setPlanError(true); });
    return () => controller.abort();
  }, [activity, api, revision, dataRevision]);

  const start = (goalKm?: number, plannedWorkoutId?: string, planTitle?: string) => setPendingRun({ goalKm, plannedWorkoutId, planTitle });
  const playButton = (label: string, action: () => void) =>
    <button type="button" aria-label={label} onClick={action} className="run-brand-button grid size-11 shrink-0 place-items-center text-black"><Play size={17} fill="currentColor" /></button>;

  return <div className="run-theme fixed inset-0 z-40 overflow-y-auto">
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="mb-[22px] flex items-center gap-3">
        <BackButton onClick={() => returnFrom(navigate, location.state?.returnTo, "/log")} />
        <h1 className="text-[28px] font-normal tracking-tight">{walking ? "Walking" : "Running"}</h1>
      </header>
      <section aria-labelledby="quick-run-heading">
        <h2 id="quick-run-heading" className="sr-only">Quick {name}</h2>
        <button type="button" onClick={() => start()} className="run-brand-button mb-5 flex min-h-[94px] w-full items-center justify-between px-5 text-left text-on-bright">
          <span><strong className="block text-[25px] leading-tight">Free {name}</strong><small className="text-sm text-on-bright/85">No distance goal</small></span>
          <Play size={25} fill="currentColor" />
        </button>
        <p className="run-muted mb-2 text-[11px] uppercase tracking-[.08em]">Or pick a distance</p>
        <div className="grid grid-cols-4 gap-2">
          {(walking ? walkingDistances : runningDistances).map(km => <button type="button" key={km} aria-label={`Start ${km} km ${name}`} onClick={() => start(km)}
            className="run-rule flex min-h-[68px] flex-col items-center justify-center border hover:bg-white/5">
            <strong className="text-xl leading-tight">{km === 21.1 ? "Half" : km + "K"}</strong><small className="run-muted text-xs">{km} km</small>
          </button>)}
        </div>
      </section>
      <section className="mt-5" aria-labelledby="planned-run-heading">
        <h2 id="planned-run-heading" className="run-muted mb-2 text-[11px] font-normal uppercase tracking-[.08em]">Planned {name}s</h2>
        {notice && <p role="status" className="mb-2 text-sm text-[var(--danger)]">{notice}</p>}
        <div className="flex items-start justify-between gap-3">
        {planError ? <p role="alert" className="run-muted text-sm">Couldn’t load plans. <button className="underline" onClick={() => setRevision(n => n + 1)}>Retry</button></p>
          : !plans ? <p className="run-muted text-sm">Loading planned {name}s…</p>
          : !plans.length ? <p className="run-muted self-center text-sm">No planned {name}s yet</p>
          : <div className="grid gap-1">{plans.map(plan => <article key={plan.id} className="run-rule flex items-center justify-between gap-3 border-b py-2">
            <div className="min-w-0"><strong className="block break-words">{plan.title}</strong><small className="run-muted">{prettyDate(plan.scheduledAt)}{plan.distanceKm ? " · " + Number(plan.distanceKm) + " km" : ""}</small></div>
            {playButton("Start " + plan.title, () => start(plan.distanceKm ? Number(plan.distanceKm) : undefined, plan.id, plan.title))}
          </article>)}</div>}
          <button type="button" onClick={() => setChoice({ kind: "single", distance: walking ? 2 : 5 })} className="run-secondary inline-flex min-h-11 shrink-0 items-center gap-1 px-3 text-sm"><Plus size={14} /> Plan {name}</button>
        </div>
      </section>
      {!walking && <section className="mt-6" aria-labelledby="run-program-heading">
        <h2 id="run-program-heading" className="run-muted mb-1 text-[11px] font-normal uppercase tracking-[.08em]">Running programs</h2>
        <div>{runPrograms.map(program => <button type="button" key={program.id}
          className="run-rule flex min-h-[70px] w-full items-center justify-between gap-3 border-b text-left hover:bg-white/5"
          onClick={() => setChoice({ kind: "program", id: program.id })}>
          <span><strong className="block text-base">{program.title}</strong><small className="run-muted text-xs">{program.level} · 4 weeks</small></span>
          <ArrowRight size={15} />
        </button>)}</div>
      </section>}
      {walking ? <footer className="mt-6 grid grid-cols-2 gap-2">
        <Link to="/workouts/walk?create=log" state={{ actionFrom: pathOf(location) }} className="run-secondary grid min-h-12 place-items-center px-2 text-sm font-semibold">Log manually</Link>
        <Link to="/workouts/walk" className="run-secondary grid min-h-12 place-items-center px-2 text-sm font-semibold">Completed walks</Link>
      </footer> : <footer className="mt-auto pt-8 text-center">
        <Link to="/workouts/run/programs" className="run-secondary flex min-h-12 items-center justify-center text-xs uppercase tracking-[.1em]">Explore training library</Link>
        <p className="run-muted mt-2 text-[11px]">Further reading · <a href="https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/" target="_blank" rel="noreferrer">NHS Couch to 5K</a> · <a href="https://www.baa.org/races/boston-10k/info-for-athletes/b-a-a-10k-training/" target="_blank" rel="noreferrer">B.A.A. 10K</a></p>
      </footer>}
    </div>
    {choice && <RunPlanDialog activity={activity} choice={choice} close={() => setChoice(undefined)} saved={() => {
      setChoice(undefined); setNotice(`Added to planned ${name}s.`); setRevision(n => n + 1);
    }} />}
    {pendingRun && <ActivityIntro activity={activity} onComplete={() => {
      navigate(gpsActivityTracker(activity), { state: { returnTo: home, startRun: true, ...pendingRun } });
    }} />}
  </div>;
}
