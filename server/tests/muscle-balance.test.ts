import { describe, expect, it } from "vitest";
import { muscleBalanceData } from "../../client/src/features/insights/muscle-balance-data";
import { buildWorkoutAnalytics } from "../src/features/insights/reports/workout-analytics";

describe("muscle balance", () => {
  it("scores an even distribution and compares the preceding period", () => {
    const data = muscleBalanceData([
      { date: "2026-12-30", sets: { CHEST: 2, BACK: 2, SHOULDER: 2, BICEPS: 2, LEG: 2, ABS: 2 } },
      { date: "2026-12-23", sets: { CHEST: 12 } },
    ], "2026-12-31", "1W");
    expect(data.current.score).toBeCloseTo(100);
    expect(data.previous.score).toBeCloseTo(0);
    expect(data.current.shares.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
  it("keeps empty periods unscored", () => {
    expect(muscleBalanceData([], "2027-01-01", "current").current.score).toBeNull();
  });
  it("returns classified set counts by day", () => {
    const result = buildWorkoutAnalytics([{
      id: "a", scheduledAt: new Date("2026-12-30T12:00:00Z"),
      workoutExercises: [
        { sets: 2, reps: 10, weight: 20, exercise: { category: "CHEST", movementFocus: null } },
        { sets: 3, reps: 8, weight: 20, exercise: { category: "CHEST", movementFocus: null } },
      ],
    }]);
    expect(result.muscleHistory).toEqual([{ date: "2026-12-30", sets: { CHEST: 5 } }]);
  });
});
