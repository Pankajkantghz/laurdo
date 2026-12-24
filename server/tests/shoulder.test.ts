import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, exerciseAliases, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { shoulderMetadata } from "../src/constants/shoulder-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const shoulders = GLOBAL_EXERCISES.filter(item => item.category === "SHOULDER");

describe("shoulder catalog", () => {
  it("keeps press and fly aliases distinct from other movements", () => {
    expect(shoulders.length).toBeGreaterThanOrEqual(45);
    expect(new Set(shoulders.map(row => shoulderMetadata(row.name).slug)).size).toBe(shoulders.length);
    expect(catalogExercise("OHP")?.name).toBe("Barbell Military Press");
    expect(catalogExercise("Cable Reverse Fly")?.name).toBe("Cable Rear Delt Fly");
    expect(catalogExercise("Dumbbell Bench Press")?.category).toBe("CHEST");
    expect(Object.values(exerciseAliases).filter(n => catalogExercise(n)?.category === "SHOULDER").length).toBeGreaterThan(0);
  });

  it.each(shoulders)("checks $name against the local artwork and guide", ({ name }) => {
    const meta = shoulderMetadata(name);
    const guide = exerciseGuides[name];
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect(guide.primaryMuscles.join(" ")).toMatch(/deltoids|trapezius|Subscapularis|Serratus anterior|Infraspinatus|Shoulder stabilizers/);
    if (name.includes("Cable")) expect(guide.equipment).toContain("Cable machine");
    if (name.includes("Resistance Band")) expect(guide.equipment).toContain("Resistance band");
    if (name.startsWith("Single-Arm")) expect(meta.laterality).toBe("Unilateral");
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });

  it("distinguishes environment, rotation direction and carry tracking", () => {
    expect(shoulderMetadata("Pike Push-ups").environments).toEqual(["Gym", "Calisthenics", "Home"]);
    expect(shoulderMetadata("Cable External Rotation").environments).toEqual(["Gym"]);
    expect(exerciseGuides["Cable Internal Rotation"].primaryMuscles).toContain("Subscapularis");
    expect(exerciseGuides["Cable External Rotation"].primaryMuscles).toContain("Infraspinatus");
    expect(shoulderMetadata("Single-Arm Overhead Dumbbell Carry").trackingType).toBe("distance");
  });

  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "OHP", category: "SHOULDER", userId: null },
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
    expect(await syncExerciseCatalog(db, "SHOULDER")).toMatchObject({ inserted: shoulders.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Barbell Military Press" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "SHOULDER")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Overhead Press" });
    await expect(syncExerciseCatalog(db, "SHOULDER")).rejects.toThrow("Conflicting shared shoulder exercises");
  });
});
