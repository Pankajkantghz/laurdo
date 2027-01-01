import { describe, expect, it, vi } from "vitest";
import { createPersonalizedPlan } from "../../client/src/features/auth/personalized-plan";
import { savePersonalizedPlan } from "../../client/src/features/auth/save-personalized-plan";
import type { ApiClient } from "../../client/src/lib/api";
import { GLOBAL_EXERCISES, exerciseAliases } from "../src/constants/exercise-catalog";
import { programCatalog, resolveDay } from "../../client/src/features/workouts/programs/program-day";
import type { ExerciseOption } from "../../client/src/features/workouts/WorkoutForm";

const catalogExercises = GLOBAL_EXERCISES.map((exercise, index) => ({
  ...exercise, id: String(index),
  aliases: Object.entries(exerciseAliases).filter(([, name]) => name === exercise.name).map(([alias]) => alias),
})) as ExerciseOption[];

describe("onboarding programs", () => {
  it("builds a mixed week on the selected days with equipment-appropriate exercises", () => {
    const plan = createPersonalizedPlan({ goal: "muscle", experience: "BEGINNER", equipment: "home", homeEquipment: ["bands"], runningLevel: "new",
      setup: { activities: ["home", "running"], days: [0, 2, 4], sessionMinutes: 30, runSurface: "road" } });
    expect(plan?.sessions.map(session => session.weekday)).toEqual([0, 2, 4]);
    expect(plan?.sessions.map(session => session.activityType)).toEqual(["GYM", "RUN", "GYM"]);
    expect(plan?.sessions[0].program?.id).toBe("home-bands");
    expect(plan?.sessions[0].day?.exercises.length).toBeLessThanOrEqual(4);
    expect(plan?.sessions[1].notes).toContain("walk");
  });
  it("includes selected sports even with few available days and avoids nutrition workouts", () => {
    const input = { goal: "fitness", experience: "INTERMEDIATE" } as const;
    const plan = createPersonalizedPlan({ ...input, setup: { activities: ["walking", "yoga", "cycling"], days: [1] } });
    expect(plan?.sessions.map(session => session.activityType)).toEqual(["WALK", "YOGA"]);
    expect(plan?.alternates).toEqual(["Cycling"]);
    expect(plan?.sessions.every(session => session.weekday === 1)).toBe(true);
    expect(createPersonalizedPlan({ ...input, setup: { activities: ["nutrition"], days: [] } })).toBeNull();
  });
  it("keeps starting runs within the reported weekly frequency", () => {
    const plan = createPersonalizedPlan({ goal: "running", experience: "INTERMEDIATE", runningLevel: "5",
      setup: { activities: ["running"], days: [0, 1, 2, 3, 4], runFrequency: "1-2" } });
    expect(plan?.sessions).toHaveLength(2);
    expect(plan?.sessions.every(session => session.activityType === "RUN")).toBe(true);
  });
  it("saves non-gym sessions and updates an existing program on retry", async () => {
    const plan = createPersonalizedPlan({ goal: "habit", experience: "BEGINNER", setup: { activities: ["yoga"], days: [0, 2] } })!;
    const request = vi.fn().mockResolvedValue({ data: { id: "saved-id" } });
    const api = { request } as unknown as ApiClient;
    expect(await savePersonalizedPlan(api, plan, "saved-id")).toBe("saved-id");
    const [path, options] = request.mock.calls[0];
    expect(path).toBe("/workouts/personal-programs/saved-id");
    expect(options.method).toBe("PATCH");
    expect(JSON.parse(options.body).days[0]).toMatchObject({ activityType: "YOGA", exercises: [] });
  });
  it("uses catalog exercises when saving a gym week", async () => {
    const plan = createPersonalizedPlan({ goal: "muscle", experience: "BEGINNER", equipment: "full",
      setup: { activities: ["gym"], days: [0, 2, 4], trainingStyle: "full" } })!;
    const catalog = programCatalog(catalogExercises);
    const missing = plan.sessions.flatMap(session => session.program && session.day ? resolveDay(session.program, session.day, catalog, {}).filter(item => !item.exercise).map(item => item.name) : []);
    expect(missing).toEqual([]);
    const request = vi.fn(async (path: string) => path === "/exercises"
      ? { data: catalogExercises }
      : { data: { id: "saved-id" } });
    await savePersonalizedPlan({ request } as unknown as ApiClient, plan);
    expect(request.mock.calls.map(([path]) => path)).toEqual(["/exercises", "/workouts/personal-programs"]);
  });
  it("resolves generated exercises to catalog movements for each equipment choice", () => {
    const catalog = programCatalog(catalogExercises);
    const missing: string[] = [];
    for (const equipment of ["full", "barbell", "dumbbells", "machines", "bands", "kettlebells", "pullup", "none", "home"] as const) {
      for (const style of ["full", "upperLower", "ppl", "auto"] as const) {
        const plan = createPersonalizedPlan({ goal: "strength", experience: "ADVANCED", equipment, homeEquipment: ["bands"],
          setup: { activities: ["gym"], days: [0, 1, 2, 3, 4, 5], trainingStyle: style } });
        for (const session of plan?.sessions ?? []) if (session.program && session.day) {
          missing.push(...resolveDay(session.program, session.day, catalog, {}).filter(item => !item.exercise && item.unit !== "m" && item.unit !== "rounds").map(item => item.name));
        }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
