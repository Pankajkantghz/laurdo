import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { exerciseMetadata } from "../src/constants/exercise-metadata";
import { absMetadata } from "../src/constants/abs-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const abs = GLOBAL_EXERCISES.filter(row => row.category === "ABS");
const keys = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json", import.meta.url), "utf8"));

describe("gym abs", () => {
  it("resolves alternate spellings and distinguishes equipment and muscle groups", () => {
    expect(new Set(abs.map(row => absMetadata(row.name).slug)).size).toBe(abs.length);
    expect(catalogExercise("Cable Wood Chop")?.name).toBe("Cable Woodchops");
    expect(catalogExercise("Low to High Cable Chop")?.name).toBe("Cable Low-to-High Woodchop");
    expect(catalogExercise("Vertical Knee Raise")?.name).toBe("Captain Chair Knee Raise");
  });
  it.each(abs)("validates $name and its animation", row => {
    const guide = exerciseGuides[row.name];
    const meta = absMetadata(row.name);
    expect(exerciseMetadata(row)).toEqual(meta);
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect(guide.primaryMuscles.length).toBeGreaterThan(0);
    if (row.name.includes("Cable")) expect(guide.equipment).toContain("Cable machine");
    if (row.name.includes("Stability Ball")) expect(guide.equipment).toContain("Stability ball");
    expect(meta.animationUrl).toBe(`/exercises/${keys[row.name.toLowerCase()]}.webp`);
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });
  it("distinguishes settings, movement patterns and tracking", () => {
    expect(absMetadata("Plank").trackingType).toBe("duration");
    expect(absMetadata("Plank Shoulder Taps").trackingType).toBe("repetitions");
    expect(absMetadata("Pallof Press")).toMatchObject({ movementPattern: "antiRotation", trackingType: "weight", environments: ["Gym"] });
    expect(absMetadata("Dead Bug").environments).toEqual(["Gym", "Home", "Calisthenics"]);
    expect(absMetadata("Ab Wheel Rollout").movementPattern).toBe("antiExtension");
  });
  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "Crunch", category: "ABS", userId: null },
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
    expect(await syncExerciseCatalog(db, "ABS")).toMatchObject({ inserted: abs.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Crunches" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "ABS")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Floor Crunch" });
    await expect(syncExerciseCatalog(db, "ABS")).rejects.toThrow("Conflicting shared abs exercises");
  });
});
