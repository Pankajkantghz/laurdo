import "./weight-goal.css";
import { useToday } from "../../lib/date-context";
import { ProfileButton } from "./ProfileButton";
import { useApi } from "../../lib/api-context";

export const WeightGoal = ({ showEmpty = false, showTimeline = false }: { showEmpty?: boolean; showTimeline?: boolean }) => {
  const { user } = useApi();
  const todayKey = useToday();
  const target = user?.targetWeightKg;
  if (!target || !user?.weightGoalDate) return showEmpty ? <section className="weight-goal weight-goal-empty"><div className="weight-goal-heading"><h2>Weight goal</h2></div><div className="weight-goal-empty-body"><p>Give your progress a direction.</p><span>Add your current and target weight to track your Weight goal.</span><ProfileButton showLabel /></div></section> : null;
  const current = user.weightKg;
  const start = user.goalStartWeightKg;
  const change = start == null ? null : target - start;
  const percent = current == null || start == null || change === null ? 0 : change === 0 ? (current === target ? 100 : 0) : Math.max(0, Math.min(100, (current - start) / change * 100));
  const goalDate = new Date(user.weightGoalDate).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const today = new Date(`${todayKey}T00:00:00Z`);
  const deadline = new Date(user.weightGoalDate); deadline.setUTCHours(0, 0, 0, 0);
  const daysLeft = Math.max(0, Math.round((deadline.getTime() - today.getTime()) / 86400000));
  const duration = user.goalDurationDays ?? 90;
  const weeks = Number((duration / 7).toFixed(1));
  const elapsedDays = Math.max(0, Math.min(duration, duration - daysLeft));
  const netChange = current == null || start == null ? null : current - start;
  const circumference = 2 * Math.PI * 46;
  const reached = current != null && (change === null || change === 0 ? current === target : change > 0 ? current >= target : current <= target);
  return <section className="weight-goal goal-tracker">
    <header className="goal-tracker-header"><div><h2>{weeks}-week weight goal</h2><p className="goal-tracker-subtitle">{change == null ? "Your personal weight target" : change === 0 ? "Maintain your starting weight" : `${change > 0 ? "Gain" : "Lose"} ${Math.abs(change).toFixed(1)} kg from your starting weight`}</p></div><ProfileButton showLabel /></header>
    <div className="goal-tracker-main">
      <div className="goal-tracker-target"><span>Target weight</span><strong>{target}<small>kg</small></strong><p>{reached ? "Target reached" : current == null ? "Add your current weight" : `${Math.abs(current - target).toFixed(1)} kg to go`}</p></div>
      <div className="goal-tracker-ring" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label="Weight goal progress"><svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="46" fill="none" stroke="var(--soft)" strokeWidth="6" /><circle cx="56" cy="56" r="46" fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} transform="rotate(-90 56 56)" /></svg><div><strong>{Math.round(percent)}<small>%</small></strong><span>complete</span></div></div>
    </div>
    <dl className="goal-tracker-weights"><div><dt>Started at</dt><dd>{start ?? "—"}<small>kg</small></dd></div><div><dt>Current weight</dt><dd>{current ?? "—"}<small>kg</small></dd></div><div><dt>Change</dt><dd>{netChange == null ? "—" : `${netChange > 0 ? "+" : ""}${netChange.toFixed(1)}`}<small>kg</small></dd></div></dl>
    {showTimeline && <section className="goal-tracker-timeline"><div><h3>Your timeline</h3><span>{elapsedDays} of {duration} days elapsed</span></div><progress value={elapsedDays} max={duration} aria-label={`${elapsedDays} of {duration} days elapsed`} /><div className="goal-timeline-markers"><span>Start</span><span>{Math.round(duration / 2)} days</span><span>Goal date</span></div><p>Update your current weight in Edit profile to keep your progress up to date.</p></section>}
    <p className="profile-editor-hint">Planned pace: {change == null ? "—" : `${Math.abs(change / (duration / 7)).toFixed(2)} kg/week`}. Weight changes vary; this is a target, not a prediction.</p>
    <footer className="goal-tracker-date"><div><span>Goal date</span><time dateTime={user.weightGoalDate.slice(0, 10)}>{goalDate}</time></div><div><span>Time remaining</span><strong>{reached ? "Goal reached" : daysLeft ? `${daysLeft} days` : "Time to review"}</strong></div></footer>
  </section>;
};
