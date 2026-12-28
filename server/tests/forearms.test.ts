import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { catalogExercise, GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";
import { exerciseGuides } from "../src/constants/exercise-guides";
import { exerciseMetadata } from "../src/constants/exercise-metadata";
import { forearmsMetadata } from "../src/constants/forearms-metadata";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";

const forearms = GLOBAL_EXERCISES.filter(row => row.category === "FOREARMS");
const keys = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json", import.meta.url), "utf8"));

describe("gym forearms", () => {
  it("resolves alternate spellings and distinguishes equipment and muscle groups", () => {
    expect(new Set(forearms.map(row => forearmsMetadata(row.name).slug)).size).toBe(forearms.length);
    expect(catalogExercise("Barbell Wrist Extension")?.name).toBe("Reverse Wrist Curl");
    expect(catalogExercise("Reverse Curl")?.name).toBe("Reverse Barbell Curl");
    expect(catalogExercise("Hex Bar Carry")?.name).toBe("Trap Bar Carry");
  });
  it.each(forearms)("validates $name and its animation", row => {
    const guide = exerciseGuides[row.name];
    const meta = forearmsMetadata(row.name);
    expect(exerciseMetadata(row)).toEqual(meta);
    expect(meta.environments).toContain("Gym");
    expect(meta.verificationStatus).toBe("PENDING_HUMAN_REVIEW");
    expect(meta.safetyInstructions.length).toBeGreaterThan(0);
    expect(meta.commonMistakes).toHaveLength(2);
    expect(guide.primaryMuscles.length).toBeGreaterThan(0);
    if (row.name.includes("Cable")) expect(guide.equipment).toContain("Cable machine");
    if (row.name.includes("EZ Bar")) expect(guide.equipment).toContain("EZ bar");
    expect(meta.animationUrl).toBe(`/exercises/${keys[row.name.toLowerCase()]}.webp`);
    const file = readFileSync(new URL("../../client/public" + meta.animationUrl, import.meta.url));
    expect(file.toString("ascii", 8, 12)).toBe("WEBP");
    expect(file.indexOf("ANIM")).toBeGreaterThan(0);
    expect(file.lastIndexOf("ANMF")).toBeGreaterThan(file.indexOf("ANMF"));
  });
  it("distinguishes settings, grips and tracking", () => {
    expect(forearmsMetadata("Suitcase Carry")).toMatchObject({ trackingType: "distance", laterality: "Unilateral" });
    expect(forearmsMetadata("Plate Pinch Hold").trackingType).toBe("duration");
    expect(forearmsMetadata("Hand Gripper Squeeze").environments).toContain("Home");
    expect(forearmsMetadata("Cable Wrist Curl").environments).toEqual(["Gym"]);
    expect(forearmsMetadata("Dumbbell Wrist Curl").grip).toBe("Underhand");
    expect(forearmsMetadata("Reverse Dumbbell Wrist Curl").grip).toBe("Overhand");
    expect(exerciseGuides["Wrist Roller"].primaryMuscles).toEqual(["Wrist flexors", "Wrist extensors"]);
  });
  it("reuses an alias ID, skips unrelated rows and stops on semantic collisions", async () => {
    const rows = [
      { id: "old", name: "Barbell Wrist Curl", category: "FOREARMS", userId: null },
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
    expect(await syncExerciseCatalog(db, "FOREARMS")).toMatchObject({ inserted: forearms.length - 1, updated: 1 });
    expect(rows[0]).toMatchObject({ id: "old", name: "Wrist Curl" });
    expect(rows[1].name).toBe("Bench Press");
    expect(await syncExerciseCatalog(db, "FOREARMS")).toMatchObject({ inserted: 0, updated: 0 });
    rows.push({ ...rows[0], id: "duplicate", name: "Palms Up Barbell Wrist Curl" });
    await expect(syncExerciseCatalog(db, "FOREARMS")).rejects.toThrow("Conflicting shared forearms exercises");
  });
});
