import { describe, expect, it } from "vitest";
import {
  buildPickerIndex, emptyExerciseFilters,
  type ExerciseFilters, type ExerciseSort,
} from "../../client/src/features/workouts/exercise-picker-options";
import type { ExerciseOption } from "../../client/src/features/workouts/WorkoutForm";

function guide(equipment: string[], primaryMuscles: string[], difficulty: NonNullable<ExerciseOption["guide"]>["difficulty"]) {
  return { equipment, primaryMuscles, secondaryMuscles: [], difficulty, instructions: [] };
}

const exercises: ExerciseOption[] = [
  { id: "1", name: "Barbell Bench Press", aliases: ["Bench"], category: "CHEST", guide: guide(["barbells"], ["Pectorals"], "Beginner") },
  { id: "2", name: "Incline Dumbbell Press", category: "CHEST", guide: guide(["Dumbbells"], ["Upper chest"], "Beginner") },
  { id: "3", name: "Cable Biceps Curl", category: "BICEPS", guide: guide(["cable"], ["Biceps"], "Intermediate") },
  { id: "4", name: "Bench Press Variation 10", category: "CHEST" },
  { id: "5", name: "Bench Press Variation 2", category: "CHEST" },
];
const index = buildPickerIndex(exercises, new Intl.Collator("en", { numeric: true }));
const ids = (results: ReturnType<typeof index.search>) => results.map(({ exercise }) => exercise.id);

function filter(filters: Partial<ExerciseFilters>, query = "") {
  return ids(index.search(query).filter(index.matchesFilters({ ...emptyExerciseFilters, ...filters })));
}

function sort(order: ExerciseSort, query = "") {
  return ids(index.search(query).sort(index.compareResults(order, new Map([["3", 0], ["2", 1]]), new Map([["2", 12], ["1", 7]]))));
}

describe("exercise picker filters", () => {
  it("matches alternatives within a facet and intersects different facets with search", () => {
    expect(filter({ equipment: ["Barbell", "Dumbbell"], muscles: ["Pectorals", "Upper chest"], difficulty: "Beginner" }, "press"))
      .toEqual(["1", "2"]);
    expect(filter({ equipment: ["Barbell", "Cable machine"], group: "Chest" })).toEqual(["1"]);
    expect(filter({ equipment: ["Barbell"], muscles: ["Upper chest"] })).toEqual([]);
  });

  it("includes custom exercises in broad groups and handles missing guide data", () => {
    expect(filter({ group: "Chest" })).toEqual(["1", "2", "4", "5"]);
    expect(filter({ group: "Chest", difficulty: "Beginner" })).toEqual(["1", "2"]);
  });

  it("indexes only muscle choices that have catalog evidence and supports grouped equipment", () => {
    expect(filter({ equipment: ["Machine"] })).toEqual(["3"]);
    expect(index.availableMuscles).toContain("Biceps");
    expect(index.availableMuscles).not.toContain("Biceps long head (biceps brachii)");
  });
});

describe("exercise picker sorting", () => {
  it("separates relevance from alphabetical order and sorts numbers naturally", () => {
    expect(sort("relevance", "bench")[0]).toBe("1");
    expect(sort("name-asc", "bench")).toEqual(["1", "5", "4"]);
    expect(sort("name-desc", "bench")).toEqual(["4", "5", "1"]);
  });

  it("uses logged frequency and recent selections in their respective sort modes", () => {
    expect(sort("personal").slice(0, 2)).toEqual(["2", "1"]);
    expect(sort("recent").slice(0, 2)).toEqual(["3", "2"]);
    expect(sort("common").slice(0, 2)).toEqual(["1", "2"]);
  });
});
