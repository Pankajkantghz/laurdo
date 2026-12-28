import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { backMetadata } from "../src/constants/back-metadata";
import { exerciseMetadata } from "../src/constants/exercise-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const back = GLOBAL_EXERCISES.filter(row => row.category === "BACK");
const keys = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json", import.meta.url), "utf8"));

describe("back catalog", () => {
  it("keeps grip variants separate and resolves alternate names", () => {
    expect(new Set(back.map(row => backMetadata(row.name).slug)).size).toBe(back.length);
    expect(catalogExercise("inverted ROW")?.name).toBe("Australian Pull-ups");
    expect(catalogExercise("Hex-Bar Deadlift")?.name).toBe("Trap Bar Deadlift");
    expect(catalogExercise("Rack Pull")?.movementFocus).toBeUndefined();
    expect(catalogExercise("V-bar lat pulldown")).not.toBe(catalogExercise("Neutral-Grip Lat Pulldown"));
    expect(catalogExercise("Ring Row")).not.toBe(catalogExercise("Inverted Row"));
  });

  it.each(back)("checks the guide and local preview for $name", row => {
    const guide = exerciseGuides[row.name];
    const meta = backMetadata(row.name);
    expect(exerciseMetadata(row)).toEqual(meta);
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect([...guide.primaryMuscles, ...guide.secondaryMuscles].join(" ")).toMatch(/Latissimus|[Tt]rapezius|Spinal erectors|Middle back/);
    if (row.name.includes("Resistance Band")) expect(guide.equipment).toContain("Resistance band");
    if (row.name.includes("Single-Arm")) expect(meta.laterality).toBe("Unilateral");
    expect(meta.animationUrl).toBe(`/exercises/${keys[row.name.toLowerCase()]}.webp`);
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });

  it("matches environments to equipment and distinguishes tracking modes", () => {
    expect(backMetadata("Pull-ups").environments).toEqual(["Gym", "Calisthenics", "Home"]);
    expect(backMetadata("Ring Rows").environments).toContain("Calisthenics");
    expect(backMetadata("Machine Row").environments).toEqual(["Gym"]);
    expect(backMetadata("Dead Hang").trackingType).toBe("duration");
    expect(backMetadata("Weighted Pull-ups").trackingType).toBe("weight");
    expect(backMetadata("Resistance Band Pull-ups").trackingType).toBe("repetitions");
  });
  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "Inverted Row", category: "BACK", userId: null },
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
    expect(await syncExerciseCatalog(db, "BACK")).toMatchObject({ inserted: back.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Australian Pull-ups" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "BACK")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Bodyweight Row" });
    await expect(syncExerciseCatalog(db, "BACK")).rejects.toThrow("Conflicting shared back exercises");
  });
});
