import { describe, expect, it } from "vitest";
import { exercisePickerSearchScore } from "../../client/src/features/exercises/ExerciseGuide";

describe("exercise picker search", () => {
  const bench = { name: "Barbell Bench Press - Medium Grip" };

  it("ranks exercise names ahead of muscle and equipment matches", () => {
    const byName = exercisePickerSearchScore(bench, "bench", ["Barbell", "Pectorals"]);
    const byEquipment = exercisePickerSearchScore(bench, "barbell pectorals", ["Barbell", "Pectorals"]);
    expect(byName).toBeGreaterThan(byEquipment);
    expect(byEquipment).toBeGreaterThan(0);
  });

  it("finds combinations of movement, muscle and equipment terms", () => {
    expect(exercisePickerSearchScore(bench, "bench pectoral", ["Barbell", "Pectorals"])).toBeGreaterThan(0);
    expect(exercisePickerSearchScore(bench, "lat pectoral", ["Barbell", "Pectorals"])).toBe(0);
  });
});
