import { describe, expect, it } from "vitest";
import { trainingPreferencesSchema } from "../src/constants/training-preferences";
import { recommendedPrograms, type TrainingPreferences } from "../../client/src/features/workouts/programs/program-recommendations";
import { homeStrengthPrograms, starterPrograms } from "../../client/src/features/workouts/programs/starter-programs";
import { catalogExercise } from "../src/constants/exercise-catalog";

describe("training preferences", () => {
  it("uses movements in the exercise library for starter programs", () => {
    const missing = [...starterPrograms, ...homeStrengthPrograms].flatMap(program => program.days.flatMap(day => day.exercises.map(exercise => exercise.name))).filter(name => !catalogExercise(name));
    expect(missing).toEqual([]);
  });
  it("recommends home plans using available equipment", () => {
    const preferences = { goal: "FITNESS", experience: "BEGINNER", workoutType: "HOME" } as const;
    for (const equipment of ["dumbbells", "kettlebells", "bands", "barbell"] as const) {
      expect(recommendedPrograms(preferences, [equipment])[0].id).toBe(`home-${equipment}`);
    }
    expect(recommendedPrograms(preferences, ["bench", "pullup"])[0].id).toBe("home-foundations");
  });
  it("uses the selected gym equipment and training style", () => {
    const preferences = { goal: "MUSCLE", experience: "INTERMEDIATE", workoutType: "GYM" } as const;
    expect(recommendedPrograms(preferences, [], { equipment: "machines" })[0].id).toBe("machines-foundation");
    expect(recommendedPrograms(preferences, [], { equipment: "full", style: "upperLower" })[0].id).toBe("ulul");
  });
  it("rejects unsupported choices and missing experience", () => {
    expect(trainingPreferencesSchema.safeParse({ goal: "MUSCLE", experience: "EXPERT", workoutType: "GYM" }).success).toBe(false);
    expect(trainingPreferencesSchema.safeParse({ goal: "MUSCLE", workoutType: "GYM" }).success).toBe(false);
  });

  const workoutTypes: TrainingPreferences["workoutType"][] = ["GYM", "HOME", "CALISTHENICS", "CROSSFIT"];
  const experiences: TrainingPreferences["experience"][] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];
  const goals: TrainingPreferences["goal"][] = ["MUSCLE", "STRENGTH", "FITNESS", "CONSISTENCY"];
  for (const workoutType of workoutTypes) for (const experience of experiences) for (const goal of goals) {
    it(`offers usable programs for ${workoutType} / ${experience} / ${goal}`, () => {
      const preferences = trainingPreferencesSchema.parse({ goal, experience, workoutType });
      const programs = recommendedPrograms(preferences);
      expect(programs.length).toBeGreaterThan(0);
      for (const program of programs) {
        expect(program.days.length).toBeGreaterThan(0);
        expect(program.days.every(day => day.exercises.length > 0)).toBe(true);
        if (experience === "BEGINNER") expect(program.level).toBe("Beginner");
      }
      if (workoutType === "HOME") expect(programs[0].id).toBe("home-foundations");
      if (workoutType === "CALISTHENICS") expect(programs[0].id).toBe("calisthenics-foundations");
      if (workoutType === "CROSSFIT") expect(programs[0].id).toBe("functional-foundations");
    });
  }
});
