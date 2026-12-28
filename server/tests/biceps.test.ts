import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { exerciseMetadata } from "../src/constants/exercise-metadata";
import { bicepsMetadata } from "../src/constants/biceps-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const biceps = GLOBAL_EXERCISES.filter(row => row.category === "BICEPS");
const keys = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json", import.meta.url), "utf8"));

describe("gym biceps", () => {
  it("resolves alternate spellings and distinguishes equipment and muscle groups", () => {
    expect(new Set(biceps.map(row => bicepsMetadata(row.name).slug)).size).toBe(biceps.length);
    expect(catalogExercise("Barbell Biceps Curl")?.name).toBe("Barbell Bicep Curl");
    expect(catalogExercise("EZ bar preacher curl")?.name).toBe("Preacher Curl");
    expect(catalogExercise("Straight Bar Preacher Curl")?.name).toBe("Barbell Preacher Curl");
    expect(catalogExercise("Chin-ups")?.category).toBe("BACK");
    expect(catalogExercise("Reverse Barbell Curl")?.category).toBe("FOREARMS");
    expect(catalogExercise("Seated Leg Curl")?.category).toBe("LEG");
  });

  it.each(biceps)("validates $name and its animation", row => {
    const guide = exerciseGuides[row.name];
    const meta = bicepsMetadata(row.name);
    expect(exerciseMetadata(row)).toEqual(meta);
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect(guide.primaryMuscles).toContain("Biceps");
    if (row.name.includes("Hammer")) expect(meta.grip).toBe("Neutral");
    if (row.name.includes("Cable")) expect(guide.equipment).toContain("Cable machine");
    if (row.name.includes("Spider")) expect(guide.equipment).toContain("Incline bench");
    expect(meta.animationUrl).toBe(`/exercises/${keys[row.name.toLowerCase()]}.webp`);
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });

  it("distinguishes training settings and tracking", () => {
    expect(bicepsMetadata("Dumbbell Bicep Curl").environments).toContain("Home");
    expect(bicepsMetadata("Ring Biceps Curl").environments).toContain("Calisthenics");
    expect(bicepsMetadata("Machine Preacher Curl").environments).toEqual(["Gym"]);
    expect(bicepsMetadata("Resistance Band Hammer Curl").trackingType).toBe("repetitions");
    expect(bicepsMetadata("Bayesian Cable Curl").laterality).toBe("Unilateral");
  });
  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "Barbell Curl", category: "BICEPS", userId: null },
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
    expect(await syncExerciseCatalog(db, "BICEPS")).toMatchObject({ inserted: biceps.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Barbell Bicep Curl" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "BICEPS")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Barbell Biceps Curl" });
    await expect(syncExerciseCatalog(db, "BICEPS")).rejects.toThrow("Conflicting shared biceps exercises");
  });
});
