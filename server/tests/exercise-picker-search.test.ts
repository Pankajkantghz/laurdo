import { describe, expect, it } from "vitest";
import { indexExercises } from "../../client/src/features/exercises/exercise-search";
import { exercisePickerSearchScore } from "../../client/src/features/exercises/ExerciseGuide";

describe("exercise picker search", () => {
  const bench = { name: "Barbell Bench Press - Medium Grip" };

  it("ranks exercise names ahead of muscle and equipment matches", () => {
    const byName = exercisePickerSearchScore(bench, "bench", ["Barbell", "Pectorals"]);
    const byEquipment = exercisePickerSearchScore(bench, "barbell pectorals", ["Barbell", "Pectorals"]);
    expect(byName).toBeGreaterThan(byEquipment);
    expect(byEquipment).toBeGreaterThan(0);
  });

  it("tolerates misspelled muscle and equipment terms without the server", () => {
    expect(exercisePickerSearchScore(bench, "brabell pecotrals", ["Barbell", "Pectorals"])).toBeGreaterThan(0);
    expect(exercisePickerSearchScore(bench, "brabell hamstrings", ["Barbell", "Pectorals"])).toBe(0);
  });

  it("finds combinations of movement, muscle and equipment terms", () => {
    expect(exercisePickerSearchScore(bench, "bench pectoral", ["Barbell", "Pectorals"])).toBeGreaterThan(0);
    expect(exercisePickerSearchScore(bench, "lat pectoral", ["Barbell", "Pectorals"])).toBe(0);
  });
});

describe("indexed exercise lookup", () => {
  const exercises = [
    { id: "1", name: "Barbell Bench Press", aliases: ["Flat bench", "Press"], displayName: "Bench Press" },
    { id: "2", name: "Press" },
    { id: "3", name: "Pull-ups", aliases: ["Chin up"] },
    { id: "4", name: "Développé couché" },
  ];
  const related = ({ id }: { id: string }) => id === "1" ? ["Pectorals", "Barbell"] : [];
  const index = indexExercises(exercises, related);

  it("prioritizes canonical names and looks up IDs, aliases and display names", () => {
    expect(index.findByName(" PRESS ")).toBe(exercises[1]);
    expect(index.findByName("flat bench")).toBe(exercises[0]);
    expect(index.findByName("bench press")).toBe(exercises[0]);
    expect(index.byId.get("3")).toBe(exercises[2]);
    expect(index.findByName("ben")).toBeUndefined();
  });

  it.each(["", "!!", "bench", "flat", "bench pec", "brabell pecotrals", "barbell pectoral", "pullup", "chin", "developpe", "bnch", "bnech", "press", "unknown"])(
    "preserves search scores and order for %j", query => {
      const expected = exercises.map(exercise => ({
        exercise, score: exercisePickerSearchScore(exercise, query, related(exercise)),
      })).filter(match => match.score > 0);
      expect(index.search(query)).toEqual(expected);
    },
  );
});
