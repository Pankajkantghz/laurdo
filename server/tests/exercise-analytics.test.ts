import { describe, expect, it } from "vitest";
import { buildExerciseAnalytics } from "../src/features/insights/reports/exercise-analytics";

describe("exercise strength records", () => {
  it("calculates records from weighted rep sets across sessions", () => {
    const base = { exerciseId: "bench", exerciseName: "Bench press", sets: 1, reps: 5, weight: 80 };
    const records = buildExerciseAnalytics([
      { id: "a", scheduledAt: new Date("2026-12-01T12:00:00Z"), workoutExercises: [base] },
      { id: "b", scheduledAt: new Date("2026-12-08T12:00:00Z"), workoutExercises: [
        { ...base, setEntries: [{ reps: 6, weight: 85 }, { reps: 1, weight: 100 }] },
      ] },
    ]);
    expect(records[0].bestSet).toEqual({ weight: 85, reps: 6 });
    expect(records[0].estimatedOneRepMax).toBe(102);
    expect(records[0].maxWeight).toBe(100);
    expect(records[0].sessionsCount).toBe(2);
  });

  it("excludes timed, bodyweight and high-rep sets from estimated max", () => {
    const records = buildExerciseAnalytics([{
      id: "a", scheduledAt: new Date("2026-12-01T12:00:00Z"), workoutExercises: [
        { exerciseId: "timed", sets: 1, reps: 1, weight: 30, measurementType: "TIME" },
        { exerciseId: "body", sets: 1, reps: 10, weight: 30, isBodyweight: true },
        { exerciseId: "high", sets: 1, reps: 20, weight: 30 },
      ],
    }]);
    expect(records.every(record => record.bestSet === null && record.estimatedOneRepMax === null)).toBe(true);
  });
});
