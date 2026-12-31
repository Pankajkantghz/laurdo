import { describe, expect, it } from "vitest";
import { GLOBAL_EXERCISES, catalogExercise } from "../src/constants/exercise-catalog";
import { buildWorkoutAnalytics } from "../src/features/insights/reports/workout-analytics";

describe("exercise classification and progress", () => {
  it("classifies known biceps, triceps and glutes independently", () => {
    expect(catalogExercise("barbell bicep curl")?.category).toBe("BICEPS");
    expect(catalogExercise("Straight-Bar Triceps Pushdown")?.category).toBe("TRICEPS");
    expect(catalogExercise("Hip Thrust")?.category).toBe("GLUTES");
    expect(catalogExercise("Unknown local exercise")).toBeUndefined();
    expect(GLOBAL_EXERCISES.some(row => row.category === "BICEPS_TRICEPS")).toBe(false);
  });
  it("recognizes program exercises and common names for the five record lifts", () => {
    for (const [name, focus] of [
      ["Bench Press", "BENCH_PRESS"], ["Barbell Bench Press", "BENCH_PRESS"],
      ["Conventional Deadlift", "DEADLIFT"], ["Sumo Deadlift", "DEADLIFT"], ["Barbell Sumo Deadlift", "DEADLIFT"],
      ["Squat", "BACK_SQUAT"], ["Back Squat", "BACK_SQUAT"], ["Barbell Back Squat", "BACK_SQUAT"],
      ["Snatch", "SNATCH"], ["Barbell Snatch", "SNATCH"],
      ["Clean & Jerk", "CLEAN_AND_JERK"], ["Barbell Clean and Jerk", "CLEAN_AND_JERK"],
    ]) expect(catalogExercise(name)?.movementFocus).toBe(focus);
    expect(catalogExercise("Bent-Over Barbell Row")?.category).toBe("BACK");
    expect(catalogExercise("Wide-Grip Lat Pulldown")?.category).toBe("BACK");
    expect(catalogExercise("EZ-Bar Preacher Curl")?.category).toBe("BICEPS");
  });
  it("shows the nine main groups even before recording sets", () => {
    expect(buildWorkoutAnalytics([]).muscleVolume.map(item => item.label)).toEqual(["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Forearms", "Abs", "Legs", "Glutes"]);
  });
  it("recovers catalog classification from saved names and retains unknown sets", () => {
    const result = buildWorkoutAnalytics([{ id: "local-workout", scheduledAt: new Date("2026-12-02T12:00:00Z"), workoutExercises: [
      { exerciseName: "Barbell Bench Press", sets: 3, reps: 8, weight: 50, exercise: null },
      { exerciseName: "Barbell Bicep Curl", sets: 4, reps: 10, weight: 20, exercise: { category: "BICEPS_TRICEPS", movementFocus: "OTHER" } },
      { exerciseName: "Hip Thrust", sets: 5, reps: 10, weight: 60, exercise: { category: "LEG", movementFocus: null } },
      { exerciseName: "Unknown local exercise", sets: 2, reps: 10, weight: 10, exercise: null },
    ] }]);
    expect(result.muscleVolume.find(item => item.category === "CHEST")?.totalSets).toBe(3);
    expect(result.muscleVolume.find(item => item.category === "BICEPS")?.totalSets).toBe(4);
    expect(result.muscleVolume.find(item => item.category === "GLUTES")?.totalSets).toBe(5);
    expect(result.muscleVolume.find(item => item.category === "OTHER")?.totalSets).toBe(2);
    expect(result.overallWorkoutTotals.totalSets).toBe(14);
    expect(result.movementFocusAnalytics.BENCH_PRESS.maxWeight).toBe(50);
  });
  it("counts unweighted sessions without inventing a personal record", () => {
    const result = buildWorkoutAnalytics([{ id: "unweighted", scheduledAt: new Date(), workoutExercises: [
      { exerciseName: "Barbell Bench Press", sets: 3, reps: 8, weight: null, exercise: null },
      { exerciseName: "Bench Press", sets: 2, reps: 8, weight: 0, exercise: null },
    ] }]);
    expect(result.movementFocusAnalytics.BENCH_PRESS.sessionsCount).toBe(1);
    expect(result.movementFocusAnalytics.BENCH_PRESS.totalSets).toBe(5);
    expect(result.movementFocusAnalytics.BENCH_PRESS.progression).toEqual([]);
    expect(result.muscleVolume.find(item => item.category === "CHEST")?.totalSets).toBe(5);
  });
  it("returns per-workout history without assigning volume to timed sets", () => {
    const result = buildWorkoutAnalytics([{ id: "session", scheduledAt: new Date("2026-12-02T12:00:00Z"), durationSeconds: 900, workoutExercises: [
      { exerciseName: "Bench Press", sets: 3, reps: 8, weight: 50, exercise: null },
      { exerciseName: "Plank", sets: 2, reps: 30, weight: null, measurementType: "TIME", exercise: null },
    ] }]);
    expect(result.workoutHistory).toEqual([{ id: "session", date: "2026-12-02", sets: 5, reps: 24, volume: 1200, durationSeconds: 900 }]);
  });
  it("preserves an explicitly chosen category on a custom exercise", () => {
    const result = buildWorkoutAnalytics([{ id: "custom", scheduledAt: new Date(), workoutExercises: [{ exerciseName: "Custom exercise", sets: 3, reps: 10, weight: 10, exercise: { category: "TRICEPS", movementFocus: "OTHER" } }] }]);
    expect(result.muscleVolume.find(item => item.category === "TRICEPS")?.totalSets).toBe(3);
  });
});
