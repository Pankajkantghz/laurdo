import { BackButton } from "../../components/common/BackButton";
import { ProfileButton } from "../auth/ProfileButton";
import { useEffect, useState } from "react";
import { gpsActivityHome, gpsActivityTracker, pathOf, returnFrom } from "../../lib/routes";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Play, Plus, CalendarDays, ClipboardList } from "lucide-react";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { useDataRevision } from "../../lib/data-sync";
import { RunPlanDialog, runPrograms, type PlanChoice } from "./RunPlanDialog";
import { ActivityIntro } from "../workouts/ActivityIntro";
import { gpsActivities, gpsVariant, type GpsActivityType } from "../../lib/activity-types";
import "./run-theme.css";

type PlannedRun = { id: string; title: string; scheduledAt: string; distanceKm: number | null; activityType?: string; activityVariant?: string | null };

export default function RunningHome({ activity = "RUN" }: { activity?: GpsActivityType }) {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const location = useLocation();
  const navigate = useNavigate();
  const { name, heading, distances, planDistance, variants } = gpsActivities[activity];
  const [variantId, setVariantId] = useState<string>(variants[0].id);
  const variant = gpsVariant(activity, variantId);
  const home = gpsActivityHome(activity);
  const training = `/workouts/${activity.toLowerCase()}`;
  const [plans, setPlans] = useState<PlannedRun[] | null>(null);
  const [planError, setPlanError] = useState(false);
  const [revision, setRevision] = useState(0);
  const [choice, setChoice] = useState<PlanChoice>();
  const [pendingRun, setPendingRun] = useState<{ goalKm?: number; plannedWorkoutId?: string; planTitle?: string; activityVariant: string }>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setPlanError(false);
    api.request<{ data: PlannedRun[] }>("/workouts?status=PENDING", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setPlans(data.filter(w => w.activityType === activity)
          .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)));
      })
      .catch(() => { if (!controller.signal.aborted) setPlanError(true); });
    return () => controller.abort();
  }, [activity, api, revision, dataRevision]);

  const start = (goalKm?: number, plan?: PlannedRun) => {
    const nextVariant = plan ? gpsVariant(activity, plan.activityVariant) : variant;
    if (nextVariant.manualOnly) {
      if (plan) navigate(`${training}/scheduled?sessionAction=start&sessionId=${encodeURIComponent(plan.id)}`, { state: { actionFrom: home } });
      else navigate(`${training}?create=log&variant=${encodeURIComponent(nextVariant.id)}`, { state: { actionFrom: home } });
      return;
    }
    setPendingRun({ goalKm, plannedWorkoutId: plan?.id, planTitle: plan?.title, activityVariant: nextVariant.id });
  };
  const manualPath = `${training}?create=log&variant=${encodeURIComponent(variant.id)}`;
  const manualButton = <Link to={manualPath} state={{ actionFrom: pathOf(location) }}
    className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-2 text-xs font-semibold hover:bg-soft"><ClipboardList size={20} className="text-accent" />Log manually</Link>;
  const playButton = (label: string, action: () => void) =>
    <button type="button" aria-label={label} onClick={action} className="grid size-11 shrink-0 place-items-center bg-action text-on-bright"><Play size={17} fill="currentColor" /></button>;
  const nextPlan = plans?.find(plan => new Date(plan.scheduledAt).getTime() >= Date.now());
  const rowing = activity === "ROWING";
  const distanceLabel = (km: number) => km < 1 ? `${Math.round(km * 1000)} m` : km === 21.1 ? "Half marathon" : `${km} km`;

  return <div className="run-theme fixed inset-0 z-40 overflow-y-auto">
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="mb-5 flex items-center gap-3">
        <BackButton onClick={() => returnFrom(navigate, location.state?.returnTo, "/log")} />
        <h1 className="min-w-0 flex-1 text-[26px] font-bold tracking-tight">{heading}</h1>
        <ProfileButton onNavigate={() => navigate("/profile")} />
      </header>
      {variants.length > 1 && <div role="group" aria-label={`${heading} type`} className="mb-4 flex flex-wrap gap-2">
        {variants.map(option => <button type="button" key={option.id} aria-pressed={option.id === variant.id}
          className={`min-h-11 flex-1 px-2 text-xs font-semibold ${option.id === variant.id ? "bg-action text-on-bright" : "bg-surface text-ink"}`}
          onClick={() => setVariantId(option.id)}>{option.label}</button>)}
      </div>}
      <section aria-label={nextPlan ? "Next planned session" : `Start ${name}`}>
        <button type="button" onClick={() => start(nextPlan?.distanceKm ? Number(nextPlan.distanceKm) : undefined, nextPlan)} className="mb-4 flex min-h-28 w-full items-center justify-between gap-3 bg-action px-5 py-4 text-left text-on-bright hover:bg-action-hover">
          <span className="min-w-0"><small className="block text-sm text-on-bright/80">{nextPlan ? "Next session" : variant.manualOnly ? "Indoor session" : rowing ? "Outdoor rowing" : `Ready to ${name}`}</small><strong className="mt-1 block line-clamp-2 text-2xl leading-tight">{nextPlan?.title ?? (variant.manualOnly ? "Log indoor cycling" : rowing ? "Start rowing" : `Free ${name}`)}</strong><small className="mt-1 block text-xs text-on-bright/85">{nextPlan ? `${prettyDate(nextPlan.scheduledAt)}${nextPlan.distanceKm ? ` · ${distanceLabel(Number(nextPlan.distanceKm))}` : ""}` : variant.manualOnly ? "Time and optional distance" : rowing ? "Track your GPS route and 500 m split" : "No distance goal"}</small></span>
          <span className="grid size-12 shrink-0 place-items-center bg-white text-action"><Play size={21} fill="currentColor" aria-hidden="true" /></span>
        </button>
      </section>
      <div className="grid grid-cols-3 gap-2" aria-label={`${heading} actions`}>
        <button type="button" onClick={() => start()} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><Plus size={20} className="text-accent" aria-hidden="true" />{variant.manualOnly ? "Indoor ride" : rowing ? "Free row" : `Free ${name}`}</button>
        <button type="button" onClick={() => setChoice({ kind: "single", distance: planDistance })} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><CalendarDays size={20} className="text-accent" aria-hidden="true" />{rowing ? "Schedule" : "Plan"}</button>
        {manualButton}
      </div>
      <section className="mt-7" aria-labelledby="planned-run-heading">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 id="planned-run-heading" className="text-base font-bold">Planned {name}s</h2><Link to={`${training}/scheduled`} state={{ fromLog: true, returnTo: home }} className="min-h-10 content-center text-xs font-semibold text-accent">See all</Link></div>
        {notice && <p role="status" className="mb-2 text-sm text-accent">{notice}</p>}
        {planError ? <p role="alert" className="bg-surface p-4 text-sm text-muted">Couldn’t load plans. <button className="text-accent underline" onClick={() => setRevision(n => n + 1)}>Retry</button></p>
          : !plans ? <p className="bg-surface p-4 text-sm text-muted">Loading planned {name}s…</p>
          : !plans.length ? <p className="bg-surface p-4 text-sm text-muted">No planned {name}s yet. Plan a session when you’re ready.</p>
          : <div className="grid gap-2">{plans.slice(0, 3).map(plan => <article key={plan.id} className="flex min-h-17 items-center justify-between gap-3 bg-surface px-3 py-2">
            <div className="min-w-0"><strong className="block truncate text-sm">{plan.title}</strong><small className="text-xs text-muted">{prettyDate(plan.scheduledAt)}{plan.distanceKm ? ` · ${distanceLabel(Number(plan.distanceKm))}` : ""}</small></div>
            {playButton("Start " + plan.title, () => start(plan.distanceKm ? Number(plan.distanceKm) : undefined, plan))}
          </article>)}</div>}
      </section>
      {!variant.manualOnly && <section className="mt-7" aria-labelledby="distance-heading">
        <h2 id="distance-heading" className="mb-3 text-base font-bold">Quick start</h2>
        <div className="grid grid-cols-2 gap-2">{distances.map(km => <button type="button" key={km} aria-label={`Start ${distanceLabel(km)} ${name}`} onClick={() => start(km)} className="flex min-h-18 items-center justify-between gap-2 bg-surface px-3 text-left hover:bg-soft"><span><strong className="block text-sm">{distanceLabel(km)}</strong><small className="text-xs text-muted">{rowing ? "Distance goal" : heading}</small></span><span className="grid size-9 shrink-0 place-items-center bg-action text-on-bright"><Play size={15} fill="currentColor" aria-hidden="true" /></span></button>)}</div>
        {activity === "SWIMMING" && <p className="mt-3 text-xs text-muted">GPS needs an above-water signal. You can log the swim manually.</p>}
      </section>}
      {activity === "RUN" && <section className="mt-7" aria-labelledby="run-program-heading">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 id="run-program-heading" className="text-base font-bold">Running programs</h2><Link to="/workouts/run/programs" className="min-h-10 content-center text-xs font-semibold text-accent">See all</Link></div>
        <div>{runPrograms.map(program => <button type="button" key={program.id}
          className="mt-2 flex min-h-16 w-full items-center justify-between gap-3 bg-surface px-3 text-left hover:bg-soft"
          onClick={() => setChoice({ kind: "program", id: program.id })}>
          <span><strong className="block text-sm">{program.title}</strong><small className="text-xs text-muted">{program.level} · 4 weeks</small></span>
          <Plus size={17} className="text-accent" />
        </button>)}</div>
      </section>}
      <Link to={training} className="mt-7 grid min-h-11 place-items-center bg-surface text-sm font-semibold hover:bg-soft">{rowing ? "Rowing history" : `Completed ${name}s`}</Link>
      {activity === "RUN" && <p className="mt-4 text-center text-[11px] text-muted">Further reading · <a href="https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/" target="_blank" rel="noreferrer">NHS Couch to 5K</a> · <a href="https://www.baa.org/races/boston-10k/info-for-athletes/b-a-a-10k-training/" target="_blank" rel="noreferrer">B.A.A. 10K</a></p>}
    </div>
    {choice && <RunPlanDialog activity={activity} variant={variant.id} choice={choice} close={() => setChoice(undefined)} saved={() => {
      setChoice(undefined); setNotice(`Added to planned ${name}s.`); setRevision(n => n + 1);
    }} />}
    {pendingRun && <ActivityIntro activity={activity} onComplete={() => {
      navigate(gpsActivityTracker(activity), { state: { returnTo: home, startRun: true, ...pendingRun } });
    }} />}
  </div>;
}
