import { describe, expect, it } from "vitest";
import { GLOBAL_EXERCISES, catalogExercise, exerciseAliases } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";

describe("shared exercise guides", () => {
  it("covers exactly the canonical catalog", () => {
    expect(Object.keys(exerciseGuides).sort()).toEqual(GLOBAL_EXERCISES.map(row => row.name).sort());
  });

  it.each(GLOBAL_EXERCISES)("has complete guidance for $name", ({ name }) => {
    const guide = exerciseGuides[name];
    expect(["Beginner", "Intermediate", "Advanced"]).toContain(guide.difficulty);
    expect(guide.instructions).toHaveLength(3);
    for (const values of [guide.instructions, guide.primaryMuscles, guide.secondaryMuscles, guide.equipment]) {
      expect(values.length).toBeGreaterThan(0);
      expect(values.every(value => value.trim().length > 0)).toBe(true);
    }
    expect(guide.secondaryMuscles.some(muscle => guide.primaryMuscles.includes(muscle))).toBe(false);
  });

  it("resolves regional and template names without adding exercises", () => {
    for (const [alias, name] of Object.entries(exerciseAliases)) {
      expect(catalogExercise(alias)?.name).toBe(name);
      expect(exerciseGuides[name]).toBeDefined();
    }
    expect(catalogExercise("Indian Dand")?.name).toBe("Hindu Push-ups (Dand)");
    expect(catalogExercise("Indian Baithak")?.name).toBe("Hindu Squats (Baithak)");
  });
});
