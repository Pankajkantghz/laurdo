import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GLOBAL_EXERCISES, catalogExercise, exerciseAliases, normalizeExerciseName } from "../src/constants/exercise-catalog";
import { chestMetadata } from "../src/constants/chest-metadata";
import { exerciseGuides } from "../src/constants/exercise-guides";

const chest = GLOBAL_EXERCISES.filter(row => row.category === "CHEST");

describe("chest catalog", () => {
  it("resolves alternate names without adding extra shared records", () => {
    expect(chest.length).toBeGreaterThanOrEqual(46);
    expect(new Set(chest.map(row => chestMetadata(row.name).slug)).size).toBe(chest.length);
    const names = new Set(chest.map(row => normalizeExerciseName(row.name)));
    for (const [alias, canonical] of Object.entries(exerciseAliases)) {
      if (!names.has(normalizeExerciseName(canonical))) continue;
      expect(names.has(normalizeExerciseName(alias))).toBe(false);
      expect(catalogExercise(alias.toUpperCase())?.name).toBe(canonical);
    }
    expect(catalogExercise(" Hex press ")?.name).toBe("Dumbbell Squeeze Press");
    expect(catalogExercise("Dumbbell hex-press")?.name).toBe("Dumbbell Squeeze Press");
  });

  it("keeps environment membership independent of muscle and strength records", () => {
    expect(chestMetadata("Standard Push-ups").environments).toEqual(["Gym", "Calisthenics", "Home"]);
    expect(chestMetadata("Barbell Bench Press").environments).toEqual(["Gym"]);
    expect(chestMetadata("Ring Dips").environments).toContain("Calisthenics");
    expect(chestMetadata("Dumbbell Floor Press").environments).toContain("Home");
    expect(chest.filter(row => row.movementFocus === "BENCH_PRESS").map(row => row.name)).toEqual(["Barbell Bench Press"]);
  });

  it.each(chest)("validates $name and its local preview", ({ name }) => {
    const guide = exerciseGuides[name];
    const meta = chestMetadata(name);
    expect(guide.primaryMuscles).toContain("Pectorals");
    expect(meta.environments).toContain("Gym");
    expect(meta.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.commonMistakes.length).toBeGreaterThan(0);
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    for (const [keyword, gear] of [["Smith", "Smith machine"], ["Ring", "Gymnastic rings"], ["Cable", "Cable machine"], ["Resistance Band", "Resistance band"], ["Barbell", "Barbell"]]) {
      if (name.includes(keyword)) expect(guide.equipment).toContain(gear);
    }
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.includes("ANIM")).toBe(true);
    expect(file.indexOf("ANMF")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });
});

describe("chest seed with legacy database names", () => {
  it("inserts only missing entries, reuses an alias ID and rejects conflicting shared rows", async () => {
    const { syncExerciseCatalog } = await import("../src/features/exercises/exercise-catalog.service");
    const rows = chest.slice(0, 22).map((exercise, index) => ({
      ...exercise, id: String(index), userId: null, movementFocus: exercise.movementFocus ?? null,
    }));
    rows[0].name = "Flat Barbell Bench Press";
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
    expect(await syncExerciseCatalog(db, "CHEST")).toMatchObject({ inserted: chest.length - 22, updated: 1 });
    expect(rows[0]).toMatchObject({ name: "Barbell Bench Press", id: "0" });
    expect(await syncExerciseCatalog(db, "CHEST")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "legacy", name: "Bench Press" });
    await expect(syncExerciseCatalog(db, "CHEST")).rejects.toThrow("Conflicting shared chest exercises");
  });
});
