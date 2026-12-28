import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { exerciseMetadata } from "../src/constants/exercise-metadata";
import { tricepsMetadata } from "../src/constants/triceps-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const triceps = GLOBAL_EXERCISES.filter(row => row.category === "TRICEPS");
const keys = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json", import.meta.url), "utf8"));

describe("gym triceps", () => {
  it("resolves alternate spellings and distinguishes equipment and muscle groups", () => {
    expect(new Set(triceps.map(row => tricepsMetadata(row.name).slug)).size).toBe(triceps.length);
    expect(catalogExercise("CGBP")?.name).toBe("Close-Grip Bench Press");
    expect(catalogExercise("Close Grip Barbell Bench Press")?.movementFocus).toBeUndefined();
    expect(catalogExercise("Bench Press")?.movementFocus).toBe("BENCH_PRESS");
    expect(catalogExercise("Triceps Dips")?.name).toBe("Parallel Bar Triceps Dips");
    expect(catalogExercise("Chest Dips")?.category).toBe("CHEST");
    expect(catalogExercise("Diamond Push-ups")?.category).toBe("CHEST");
    expect(catalogExercise("Cable Glute Kickback")?.category).toBe("GLUTES");
    expect(catalogExercise("One Arm Cable Kickback")?.category).toBe("TRICEPS");
  });

  it.each(triceps)("validates $name and its animation", row => {
    const guide = exerciseGuides[row.name];
    const meta = tricepsMetadata(row.name);
    expect(exerciseMetadata(row)).toEqual(meta);
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect(guide.primaryMuscles).toContain("Triceps");
    if (row.name.startsWith("Single-Arm")) expect(meta.laterality).toBe("Unilateral");
    if (row.name.includes("Cable")) expect(guide.equipment).toContain("Cable machine");
    if (row.name.includes("EZ-Bar")) expect(guide.equipment).toContain("EZ bar");
    expect(meta.animationUrl).toBe(`/exercises/${keys[row.name.toLowerCase()]}.webp`);
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });

  it("distinguishes training settings and tracking", () => {
    expect(tricepsMetadata("Dumbbell Skull Crusher").environments).toContain("Home");
    expect(tricepsMetadata("Bench Dips").environments).toContain("Calisthenics");
    expect(tricepsMetadata("Seated Dip Machine").environments).toEqual(["Gym"]);
    expect(tricepsMetadata("Seated Dip Machine").trackingType).toBe("weight");
    expect(tricepsMetadata("Bodyweight Triceps Extension").trackingType).toBe("repetitions");
    expect(tricepsMetadata("Reverse-Grip Triceps Pushdown").grip).toBe("Underhand");
    expect(tricepsMetadata("Cable Triceps Kickback").laterality).toBe("Unilateral");
  });
  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "CGBP", category: "TRICEPS", userId: null },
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
    expect(await syncExerciseCatalog(db, "TRICEPS")).toMatchObject({ inserted: triceps.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Close-Grip Bench Press" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "TRICEPS")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Close Grip Barbell Bench Press" });
    await expect(syncExerciseCatalog(db, "TRICEPS")).rejects.toThrow("Conflicting shared triceps exercises");
  });
});
