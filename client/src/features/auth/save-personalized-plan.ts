import type { ApiClient } from "../../lib/api";
import type { ExerciseOption } from "../workouts/WorkoutForm";
import { buildTrainingDay, programCatalog, resolveDay, type TrainingDay } from "../workouts/programs/program-day";
import { planWeekdays, type PersonalizedPlan } from "./personalized-plan";

export async function savePersonalizedPlan(api: ApiClient, plan: PersonalizedPlan, existingId?: string) {
  const needsCatalog = plan.sessions.some(session => session.activityType === "GYM");
  const exercises = needsCatalog ? (await api.request<{ data: ExerciseOption[] }>("/exercises")).data : [];
  const catalog = programCatalog(exercises);
  const created = new Map<string, ExerciseOption>();
  const days: TrainingDay[] = [];
  for (const session of plan.sessions) {
    const title = `${planWeekdays[session.weekday]} · ${session.title}`.slice(0, 200);
    if (session.program && session.day) {
      const day = { ...session.day, title: session.title, note: session.notes };
      const items = resolveDay(session.program, day, catalog, {});
      const missing = items.filter(item => !item.exercise && item.unit !== "m" && item.unit !== "rounds");
      if (missing.length) throw new Error(`Exercise catalog entries unavailable: ${missing.map(item => item.name).join(", ")}. Please try again after the catalog is updated.`);
      const trainingDay = await buildTrainingDay(api, { ...session.program, rules: [] }, day, items, created);
      days.push({ ...trainingDay, title });
    } else {
      days.push({ title, activityType: session.activityType, comments: session.notes.slice(0, 2000), exercises: [] });
    }
  }
  const result = await api.request<{ data: { id: string } }>(existingId ? `/workouts/personal-programs/${existingId}` : "/workouts/personal-programs", {
    method: existingId ? "PATCH" : "POST", body: JSON.stringify({ title: plan.title, description: plan.description, days }),
  }, false);
  return result.data.id;
}
