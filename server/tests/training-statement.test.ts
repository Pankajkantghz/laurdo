import { describe, expect, it } from "vitest";
import { buildTrainingStatement } from "../src/features/insights/reports/training-statement.js";

const exercise = {
  exerciseName: "Bench Press", sets: 2, reps: 8, weight: 50,
  isBodyweight: false, measurementType: "REPS" as const, setEntries: null,
  exercise: { category: "CHEST" },
};

describe("training statement", () => {
  it("includes individual sets, daily totals and the period summary", () => {
    const result = buildTrainingStatement([
      { scheduledAt: new Date("2026-12-30T12:00:00Z"), workoutExercises: [exercise] },
      { scheduledAt: new Date("2026-12-31T12:00:00Z"), workoutExercises: [
        { ...exercise, setEntries: [{ reps: 6, weight: 55 }, { reps: 5, weight: 60 }] },
      ] },
    ], "2026-12-30", "2026-12-31");
    expect(result.rows.map(row => row.volume)).toEqual([400, 400, 330, 300]);
    expect(result.rows.map(row => row.set)).toEqual([1, 2, 1, 2]);
    expect(result.summary).toEqual({ trainingDays: 2, totalSets: 4, totalVolume: 1430 });
    expect(result.dayTotals[1]).toEqual({ date: "2026-12-31", sets: 2, volume: 630 });
  });

  it("uses the client's date and leaves unrecorded load blank", () => {
    const result = buildTrainingStatement([
      { scheduledAt: new Date("2026-12-31T20:00:00Z"), workoutExercises: [
        { ...exercise, weight: null, isBodyweight: true, exercise: null },
        { ...exercise, measurementType: "TIME", reps: 30 },
      ] },
    ], "2027-01-01", "2027-01-01", "Asia/Kolkata");
    expect(result.rows[0]).toMatchObject({ date: "2027-01-01", muscle: "Other", weight: null, volume: null, bodyweight: true });
    expect(result.rows[2]).toMatchObject({ reps: null, seconds: 30, weight: null, volume: null });
    expect(result.summary.totalVolume).toBe(0);
  });
});
