import test from "node:test";
import assert from "node:assert/strict";
import { legacyWorkoutInsights } from "../src/features/insights/legacy-workout-insights.ts";

test("older API workouts produce history, muscle counts and strength points", () => {
  const workout = {
    id: "w1", status: "COMPLETED", activityType: "GYM", scheduledAt: "2026-12-31T10:00:00Z", durationSeconds: 1200,
    workoutExercises: [{ exerciseId: "e1", exerciseName: "Bench Press", exercise: { category: "CHEST" },
      sets: 2, reps: 8, weight: 50, setEntries: [{ reps: 8, weight: 50 }, { reps: 6, weight: 55 }] }],
  };
  const result = legacyWorkoutInsights([workout, { ...workout, id: "future", scheduledAt: "2027-01-02T10:00:00Z" }], "2027-01-01");
  assert.deepEqual(result.workoutHistory, [{ id: "w1", date: "2026-12-31", sets: 2, reps: 14, volume: 730, durationSeconds: 1200,
    exercises: [{ name: "Bench Press", sets: 2, reps: 14, volume: 730, maxWeight: 55 }] }]);
  assert.deepEqual(result.muscleHistory, [{ date: "2026-12-31", sets: { CHEST: 2 } }]);
  assert.equal(result.exerciseAnalytics[0].maxWeight, 55);
  assert.equal(result.exerciseAnalytics[0].sessionsCount, 1);
});
