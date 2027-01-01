import { useState } from "react";
import { Dialog } from "../../components/ui/dialog";
import { useApi } from "../../lib/api-context";
import { useLanguage } from "../../lib/language";
import { notify } from "../../lib/notifications";
import { planWeekdays, type PersonalizedPlan } from "./personalized-plan";
import { savePersonalizedPlan } from "./save-personalized-plan";

export function PersonalizedPlanDialog({ plan, close }: { plan: PersonalizedPlan; close: () => void }) {
  const { api } = useApi();
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await savePersonalizedPlan(api, plan);
      notify.success(t("Program saved to My programs."));
      close();
    } catch (err) { setError(err instanceof Error ? err.message : t("Could not save program.")); }
    finally { setBusy(false); }
  };
  return <Dialog open title={t("My starting program")} onOpenChange={open => { if (!open && !busy) close(); }}>
    <div className="mt-3 grid gap-3">
      <p className="text-sm text-muted">{t("Based on your onboarding answers. Review the sessions before saving.")}</p>
      {plan.sessions.map((session, index) => <details key={`${session.weekday}-${index}`} className="bg-canvas px-3 py-2">
        <summary className="cursor-pointer py-1 text-sm font-semibold">{t(planWeekdays[session.weekday])} · {t(session.title)}</summary>
        {session.day && <ul className="mt-2 grid gap-1 text-xs">{session.day.exercises.map((exercise, i) => <li key={i}>{exercise.name} · {exercise.sets} × {exercise.reps} {exercise.unit ?? t("reps")}</li>)}</ul>}
        <p className="mt-2 whitespace-pre-line text-xs text-muted">{session.notes}</p>
      </details>)}
      {plan.alternates.length > 0 && <p className="text-xs text-muted">{t("Alternate with these activities on future weeks")}: {plan.alternates.join(", ")}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button type="button" disabled={busy} className="min-h-12 bg-action px-4 font-semibold text-on-bright disabled:opacity-50" onClick={() => void save()}>{busy ? t("Saving…") : t("Save to My programs")}</button>
    </div>
  </Dialog>;
}
