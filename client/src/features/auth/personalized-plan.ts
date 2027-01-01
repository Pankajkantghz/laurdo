import type { OnboardingPreferences, User } from "../../lib/api-context";
import type { ActivityType } from "../../lib/activity-types";
import { recommendedPrograms } from "../workouts/programs/program-recommendations";
import type { ProgramDay, WorkoutProgram } from "../workouts/programs/workout-programs";
import type { SetupActivity } from "./onboarding-options";

type PlanInput = Pick<OnboardingPreferences, "goal" | "equipment" | "homeEquipment" | "runningLevel" | "setup"> & {
  experience: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
};
export type PlanSession = { weekday: number; activityType: ActivityType; title: string; notes: string; program?: WorkoutProgram; day?: ProgramDay };
export type PersonalizedPlan = { title: string; description: string; sessions: PlanSession[]; alternates: string[] };

const sports: Partial<Record<SetupActivity, ActivityType>> = {
  running: "RUN", walking: "WALK", cycling: "CYCLING", hiking: "HIKING", skating: "SKATING",
  rowing: "ROWING", swimming: "SWIMMING", yoga: "YOGA", sports: "OTHER", other: "OTHER",
};
const labels: Record<SetupActivity, string> = { gym: "Gym", home: "Home workout", running: "Run", walking: "Walk", cycling: "Cycling", hiking: "Hike", skating: "Skating", rowing: "Rowing", swimming: "Swimming", yoga: "Yoga", sports: "Sports", other: "Activity", nutrition: "Nutrition" };
export const planWeekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function planFromProfile(user: User | null): PersonalizedPlan | null {
  const prefs = user?.onboardingPreferences;
  if (!prefs) return null;
  const activities: SetupActivity[] = prefs.training === "both" ? ["gym", "running"] : prefs.training === "activities" ? [] : [prefs.training];
  const days = [0, 2, 4, 1, 3, 5, 6].slice(0, prefs.trainingDays).sort((a, b) => a - b);
  return createPersonalizedPlan({ ...prefs, experience: user?.trainingPreferences?.experience ?? "BEGINNER",
    setup: { activities, days, ...prefs.setup } });
}

// Build a repeatable first week. Extra selected sports can share a day as easy sessions.
export function createPersonalizedPlan(input: PlanInput): PersonalizedPlan | null {
  const setup = input.setup;
  const selected: SetupActivity[] = [...new Set((setup?.activities ?? []).filter(item => item !== "nutrition"))];
  if (!selected.length || !setup?.days?.length) return null;
  const days = [...new Set(setup.days)].filter(day => Number.isInteger(day) && day >= 0 && day <= 6).sort((a, b) => a - b);
  if (!days.length) return null;
  const priority: SetupActivity[] = input.goal === "running" ? ["running", "gym", "home"] : input.goal === "mobility" ? ["yoga", "walking", "gym", "home"] : ["gym", "home", "running"];
  const preferred = [...priority.filter(item => selected.includes(item)), ...selected.filter(item => !priority.includes(item))];
  const order = preferred.slice(0, days.length * 2);
  const alternates = preferred.slice(order.length).map(item => item === "other" && setup.otherActivity?.trim() ? setup.otherActivity.trim() : labels[item]);
  const gymSlots = selected.length > 1 ? Math.ceil(days.length / 2) : days.length;
  const fullGym = !input.equipment || input.equipment === "full";
  const requestedStyle = setup.trainingStyle && setup.trainingStyle !== "auto" ? setup.trainingStyle :
    fullGym && gymSlots >= 4 && input.experience !== "BEGINNER" ? "upperLower" : "full";
  const gymCap = !fullGym || input.experience === "BEGINNER" || requestedStyle === "full" ? 3 :
    requestedStyle === "ppl" ? (gymSlots >= 6 && input.experience === "ADVANCED" ? 6 : 3) : 4;
  const runCap = input.runningLevel === "new" || setup.runFrequency === "0" ? 2 :
    setup.runFrequency === "1-2" ? 2 : 3;
  const cap = (activity: SetupActivity) => activity === "gym" ? gymCap : activity === "home" ? 3 : activity === "running" ? runCap : 5;
  const counts = new Map<SetupActivity, number>();
  const sequence: SetupActivity[] = [];
  const add = (activity: SetupActivity) => { sequence.push(activity); counts.set(activity, (counts.get(activity) ?? 0) + 1); };
  order.forEach(add);
  const desired = Math.max(order.length, days.length);
  while (sequence.length < desired) {
    const candidates = order.filter(activity => (counts.get(activity) ?? 0) < cap(activity));
    if (!candidates.length) break;
    const next = candidates.reduce((best, activity) => (counts.get(activity) ?? 0) < (counts.get(best) ?? 0) ? activity : best);
    add(next);
  }
  const programFor = (activity: "gym" | "home") => {
    const home = activity === "home" || ["home", "none", "bands", "kettlebells", "pullup"].includes(input.equipment ?? "full");
    const gear = activity === "home" || input.equipment === "home" ? input.homeEquipment ?? [] :
      input.equipment === "bands" || input.equipment === "kettlebells" || input.equipment === "pullup" ? [input.equipment] : [];
    return recommendedPrograms({ goal: input.goal === "muscle" ? "MUSCLE" : input.goal === "strength" ? "STRENGTH" : "FITNESS",
      experience: input.experience, workoutType: home ? "HOME" : "GYM" }, gear,
    { equipment: activity === "gym" ? input.equipment : undefined, style: requestedStyle })[0];
  };
  const gymCounts = { gym: 0, home: 0 };
  let runCount = 0;
  const slotCount = Math.min(sequence.length, days.length);
  const sessions = sequence.map((activity, index): PlanSession => {
    const weekday = days[Math.floor((index % slotCount) * days.length / slotCount)];
    const label = activity === "other" && setup.otherActivity?.trim() ? setup.otherActivity.trim() : labels[activity];
    if (activity === "gym" || activity === "home") {
      const program = programFor(activity);
      const day = program.days[gymCounts[activity]++ % program.days.length];
      const limit = (setup.sessionMinutes ?? 60) <= 30 ? 4 : (setup.sessionMinutes ?? 60) <= 45 ? 5 : day.exercises.length;
      const adjusted = { ...day, exercises: day.exercises.slice(0, limit) };
      const notes = [day.note, `Session time budget: ${setup.sessionMinutes ?? 60} min.`,
        "Use a comfortable load and leave a few reps in reserve.", setup.areas?.length ? "Review movements with your reported areas of concern in mind. Stop if a movement hurts." : "",
        setup.sleep === "under6" ? "If tired, shorten the session or take a recovery day." : "", ...program.rules].filter(Boolean).join("\n");
      return { weekday, activityType: "GYM", title: `${label} · ${day.title}`, notes, program, day: adjusted };
    }
    const runInstruction = activity === "running" ? (input.runningLevel === "new" ? "Walk 5 minutes, then alternate 1 minute easy running and 2 minutes walking up to 6 times. Finish with an easy walk." :
      runCount++ === 1 && (input.runningLevel === "10" || input.runningLevel === "half") ? "After an easy warm-up, try 3 controlled 3-minute efforts with 2 minutes easy between. Finish easy." : "Run at a conversational effort for a duration you already tolerate.") : "";
    const notes = activity === "running" ? [runInstruction,
      `Surface: ${setup.runSurface ?? "road"}.`, setup.race && setup.race !== "none" ? `Race interest: ${setup.race}. Build gradually from your current base.` : "", "Warm up and cool down with easy walking."].filter(Boolean).join(" ") :
      activity === "yoga" ? "Try 15–20 minutes of gentle mobility and breathing. Stay within a comfortable range." : `Easy ${label.toLowerCase()} session. Start with a comfortable duration you already tolerate and take breaks as needed.`;
    return { weekday, activityType: sports[activity] ?? "OTHER", title: label, notes };
  }).sort((a, b) => a.weekday - b.weekday);
  const description = "Personalized starting week from your onboarding answers. Repeat or adjust the sessions to fit your recovery. When multiple sessions share a day, keep the extra session easy or move it to another day." +
    (alternates.length ? ` Alternate in future weeks: ${alternates.join(", ")}.` : "");
  return { title: "My starting program", description, sessions, alternates };
}
