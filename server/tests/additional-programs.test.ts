import { describe, expect, it } from "vitest";
import { additionalPrograms } from "../../client/src/features/workouts/programs/additional-programs";
import { workoutPrograms } from "../../client/src/features/workouts/programs/workout-programs";
import { buildTrainingDay, programCatalog, resolveDay } from "../../client/src/features/workouts/programs/program-day";
import { catalogExercise } from "../src/constants/exercise-catalog";

describe("additional workout programs", () => {
  it("uses unique library IDs and exercises with catalog guidance", () => {
    expect(new Set(workoutPrograms.map(program => program.id)).size).toBe(workoutPrograms.length);
    for (const program of additionalPrograms) {
      expect(new Set(program.days.map(day => day.day)).size).toBe(program.days.length);
      expect(program.days.length).toBeGreaterThanOrEqual(2);
      for (const day of program.days) for (const exercise of day.exercises) {
        expect(catalogExercise(exercise.name), `${program.title}: ${exercise.name}`).toBeDefined();
      }
    }
  });

  it("builds each session with existing exercises and preserves timed sets", async () => {
    for (const program of additionalPrograms) for (const day of program.days) {
      const catalog = programCatalog(day.exercises.map((exercise, index) => ({ id: String(index), name: exercise.name })));
      const items = resolveDay(program, day, catalog, {});
      const api = { request: async () => { throw new Error("Unexpected custom exercise creation"); } };
      const result = await buildTrainingDay(api as never, program, day, items, new Map());
      expect(result.exercises).toHaveLength(day.exercises.length);
      result.exercises.forEach((exercise, index) => {
        expect(exercise.measurementType).toBe(day.exercises[index].unit === "sec" ? "TIME" : "REPS");
        expect(exercise.sets).toBeGreaterThan(0);
        expect(exercise.reps).toBeGreaterThan(0);
      });
    }
  });
});
