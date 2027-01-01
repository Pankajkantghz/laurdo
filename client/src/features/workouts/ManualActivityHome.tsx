import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CalendarDays, ClipboardList, History, Play } from "lucide-react";
import { BackButton } from "../../components/common/BackButton";
import { ActivityTypeIcon } from "../../components/common/ActivityTypeIcon";
import { ProfileButton } from "../auth/ProfileButton";
import { useApi } from "../../lib/api-context";
import { prettyDate } from "../../lib/api";
import { useDataRevision } from "../../lib/data-sync";
import { pathOf, returnFrom, trainingPath } from "../../lib/routes";

type ManualActivity = "ROWING" | "YOGA" | "OTHER";
type Session = { id: string; title: string; scheduledAt: string; activityType?: string; durationSeconds?: number | null; distanceKm?: number | null };

const details: Record<ManualActivity, { heading: string; action: string; description: string; metrics: string[] }> = {
  ROWING: { heading: "Rowing", action: "Log a row", description: "Track your time, distance, and session notes.", metrics: ["Duration", "Distance", "Notes"] },
  YOGA: { heading: "Yoga", action: "Log yoga", description: "Record your practice, time, and notes.", metrics: ["Duration", "Practice", "Notes"] },
  OTHER: { heading: "Other activity", action: "Log activity", description: "Keep a record of any activity you do.", metrics: ["Duration", "Distance", "Notes"] },
};

export default function ManualActivityHome({ activity }: { activity: ManualActivity }) {
  const { api } = useApi();
  const dataRevision = useDataRevision();
  const location = useLocation();
  const navigate = useNavigate();
  const home = pathOf(location);
  const base = trainingPath(activity);
  const config = details[activity];
  const [pending, setPending] = useState<Session[] | null>(null);
  const [recent, setRecent] = useState<Session[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    Promise.all([
      api.request<{ data: Session[] }>("/workouts?status=PENDING", { signal: controller.signal }),
      api.request<{ data: Session[] }>("/workouts?status=COMPLETED", { signal: controller.signal }),
    ]).then(([planned, completed]) => {
      if (controller.signal.aborted) return;
      setPending(planned.data.filter(item => item.activityType === activity).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)));
      setRecent(completed.data.filter(item => item.activityType === activity).sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt)));
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [activity, api, dataRevision, retry]);

  const next = pending?.find(item => new Date(item.scheduledAt).getTime() >= Date.now());
  const logPath = `/log/session/new?type=${activity.toLowerCase()}`;
  const schedulePath = `${trainingPath(activity, "scheduled")}?create=schedule`;
  const actionState = { fromLog: true, returnTo: home, actionFrom: home };
  const startScheduled = (id: string) => navigate(`${trainingPath(activity, "scheduled")}?sessionAction=start&sessionId=${encodeURIComponent(id)}`, { state: actionState });

  return <div className="fixed inset-0 z-40 overflow-y-auto bg-canvas text-ink">
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-5 pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <header className="mb-5 flex items-center gap-3">
        <BackButton onClick={() => returnFrom(navigate, location.state?.returnTo, "/log")} />
        <h1 className="min-w-0 flex-1 text-[26px] font-bold tracking-tight">{config.heading}</h1>
        <ProfileButton onNavigate={() => navigate("/profile")} />
      </header>

      {next ? <button type="button" onClick={() => startScheduled(next.id)} className="mb-4 flex min-h-28 w-full items-center justify-between gap-3 bg-action px-5 py-4 text-left text-on-bright hover:bg-action-hover">
        <span className="min-w-0"><small className="block text-sm text-on-bright/80">Next session</small><strong className="mt-1 block line-clamp-2 text-2xl leading-tight">{next.title}</strong><small className="mt-1 block text-xs text-on-bright/85">{prettyDate(next.scheduledAt)}</small></span>
        <span className="grid size-12 shrink-0 place-items-center bg-white text-action"><Play size={20} fill="currentColor" aria-hidden="true" /></span>
      </button> : <Link to={logPath} state={actionState} className="mb-4 flex min-h-28 w-full items-center justify-between gap-3 bg-action px-5 py-4 text-left text-on-bright hover:bg-action-hover">
        <span className="min-w-0"><small className="block text-sm text-on-bright/80">Ready to move</small><strong className="mt-1 block text-2xl leading-tight">{config.action}</strong><small className="mt-1 block text-xs text-on-bright/85">{config.description}</small></span>
        <span className="grid size-12 shrink-0 place-items-center bg-white text-action"><ActivityTypeIcon type={activity} size={22} /></span>
      </Link>}

      <div className="grid grid-cols-3 gap-2" aria-label={`${config.heading} actions`}>
        <Link to={logPath} state={actionState} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><ClipboardList size={20} className="text-accent" />Log now</Link>
        <Link to={schedulePath} state={actionState} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><CalendarDays size={20} className="text-accent" />Schedule</Link>
        <Link to={base} className="flex min-h-20 flex-col items-center justify-center gap-2 bg-surface px-1 text-center text-xs font-semibold hover:bg-soft"><History size={20} className="text-accent" />History</Link>
      </div>

      <section className="mt-7" aria-labelledby="manual-planned-heading">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 id="manual-planned-heading" className="text-base font-bold">Planned sessions</h2><Link to={trainingPath(activity, "scheduled")} className="min-h-10 content-center text-xs font-semibold text-accent">See all</Link></div>
        {loadError ? <p role="alert" className="bg-surface p-4 text-sm text-muted">Couldn’t load sessions. <button type="button" className="text-accent underline" onClick={() => setRetry(value => value + 1)}>Retry</button></p>
          : !pending ? <p className="bg-surface p-4 text-sm text-muted">Loading sessions…</p>
          : !pending.length ? <p className="bg-surface p-4 text-sm text-muted">No sessions planned yet. Schedule one when you’re ready.</p>
          : <div className="grid gap-2">{pending.slice(0, 3).map(session => <button type="button" key={session.id} onClick={() => startScheduled(session.id)} className="flex min-h-16 w-full items-center justify-between gap-3 bg-surface px-3 text-left hover:bg-soft"><span className="min-w-0"><strong className="block truncate text-sm">{session.title}</strong><small className="text-xs text-muted">{prettyDate(session.scheduledAt)}</small></span><Play size={17} className="shrink-0 text-accent" fill="currentColor" /></button>)}</div>}
      </section>

      <section className="mt-7" aria-labelledby="manual-recent-heading">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 id="manual-recent-heading" className="text-base font-bold">Recent {config.heading.toLowerCase()}</h2><Link to={base} className="min-h-10 content-center text-xs font-semibold text-accent">See all</Link></div>
        {!recent ? <p className="bg-surface p-4 text-sm text-muted">{loadError ? "Recent sessions unavailable." : "Loading history…"}</p>
          : !recent.length ? <p className="bg-surface p-4 text-sm text-muted">Your logged sessions will appear here.</p>
          : <div className="grid gap-2">{recent.slice(0, 3).map(session => <Link key={session.id} to={`/activities/workout/${encodeURIComponent(session.id)}`} className="flex min-h-16 items-center justify-between gap-3 bg-surface px-3 hover:bg-soft"><span className="min-w-0"><strong className="block truncate text-sm">{session.title}</strong><small className="text-xs text-muted">{prettyDate(session.scheduledAt)}{session.durationSeconds ? ` · ${Math.round(session.durationSeconds / 60)} min` : ""}</small></span><span className="text-lg text-accent">›</span></Link>)}</div>}
      </section>

      <section className="mt-7 bg-surface p-4" aria-label="What you can record">
        <h2 className="text-sm font-bold">What you can record</h2>
        <p className="mt-2 text-xs leading-5 text-muted">{config.description}</p>
        <div className="mt-3 flex flex-wrap gap-2">{config.metrics.map(metric => <span key={metric} className="bg-canvas px-2 py-1.5 text-[11px] text-accent">{metric}</span>)}</div>
      </section>
    </div>
  </div>;
}
