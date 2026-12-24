import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { exerciseMetadata, inCatalogScope } from "../src/constants/exercise-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const legs = GLOBAL_EXERCISES.filter(row => inCatalogScope(row.category, "LEGS"));
const keys = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json", import.meta.url), "utf8"));

describe("gym legs and glutes", () => {
  it("includes both categories and preserves existing strength and alias mappings", () => {
    expect(new Set(legs.map(row => row.category))).toEqual(new Set(["LEG", "GLUTES"]));
    expect(new Set(legs.map(row => exerciseMetadata(row)?.slug)).size).toBe(legs.length);
    expect(catalogExercise("Indian Baithak")?.name).toBe("Hindu Squats (Baithak)");
    expect(catalogExercise("RDL")?.movementFocus).toBe("DEADLIFT");
    expect(catalogExercise("Single leg RDL")?.movementFocus).toBeUndefined();
    expect(catalogExercise("Barbell Hip Thrust")?.category).toBe("GLUTES");
    expect(catalogExercise("Cable Hip Adduction")?.category).toBe("LEG");
    expect(catalogExercise("Cable Hip Abduction")?.category).toBe("GLUTES");
    expect(catalogExercise("Sumo Deadlift")?.category).toBe("BACK");
  });

  it.each(legs)("validates $name and its original local media", row => {
    const guide = exerciseGuides[row.name];
    const meta = exerciseMetadata(row)!;
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect(guide.primaryMuscles.join(" ")).toMatch(/Quadriceps|Hamstrings|Glute|Calves|Hip adductors|Hip flexors|Tibialis/);
    if (row.category === "GLUTES") expect(guide.primaryMuscles.join(" ")).toContain("Glute");
    if (row.name.includes("Cable")) expect(guide.equipment).toContain("Cable machine");
    if (row.name.startsWith("Single-Leg")) expect(meta.laterality).toBe("Unilateral");
    expect(meta.animationUrl).toBe(`/exercises/${keys[row.name.toLowerCase()]}.webp`);
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });

  it("distinguishes home, calisthenics and loaded exercises", () => {
    const meta = (name: string) => exerciseMetadata(catalogExercise(name)!)!;
    expect(meta("Air Squats").environments).toEqual(["Gym", "Calisthenics", "Home"]);
    expect(meta("Smith Machine Calf Raise").environments).toEqual(["Gym"]);
    expect(meta("Wall Sit").trackingType).toBe("duration");
    expect(meta("Nordic Curl").trackingType).toBe("repetitions");
    expect(meta("Dumbbell RDL").trackingType).toBe("weight");
  });
  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "RDL", category: "LEGS", userId: null },
      { id: "chest", name: "Bench Press", category: "CHEST", userId: null },
    ];
    const tx = {
      $executeRaw: async () => 1,
      exercise: {
        findMany: async () => [...rows],
        update: async ({ where, data }: { where: { id: string }; data: object }) =>
          Object.assign(rows.find(row => row.id === where.id)!, data),
        create: async ({ data }: { data: typeof rows[number] }) =>
          rows.push({ ...data, id: String(rows.length) }),
      },
    };
    const db = { $transaction: (fn: (client: typeof tx) => Promise<unknown>) => fn(tx) } as unknown as Parameters<typeof syncExerciseCatalog>[0];
    expect(await syncExerciseCatalog(db, "LEGS")).toMatchObject({ inserted: legs.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Romanian Deadlift" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "LEGS")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Barbell Romanian Deadlift" });
    await expect(syncExerciseCatalog(db, "LEGS")).rejects.toThrow("Conflicting shared leg exercises");
  });
});
