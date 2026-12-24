import { expect, it } from "vitest";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";
import { GLOBAL_EXERCISES, catalogExercise } from "../src/constants/exercise-catalog";

const url = process.env.LOCAL_CATALOG_TEST_DATABASE_URL;

it.skipIf(!url)("keeps leg and glute IDs, workout links and all unrelated rows stable on repeat seeds", async () => {
  const parsed = new URL(url!);
  if (parsed.host !== "127.0.0.1:5544" || parsed.pathname !== "/laurdo_catalog_local" || parsed.search) {
    throw new Error("Isolated local catalog required");
  }
  const pool = new Pool({ connectionString: url });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  const snapshot = () => prisma.exercise.findMany({
    orderBy: { id: "asc" },
    include: { workoutExercises: { select: { id: true }, orderBy: { id: "asc" } } },
  });
  try {
    await syncExerciseCatalog(prisma, "LEGS");
    const before = await snapshot();
    const repeat = await syncExerciseCatalog(prisma, "LEGS");
    expect(repeat).toMatchObject({ inserted: 0, updated: 0, repaired: 0 });
    expect(await snapshot()).toEqual(before);
    const rows = before.filter(row => ["LEG", "GLUTES"].includes(row.category) && row.userId === null);
    expect(rows.map(row => row.name).sort()).toEqual(
      GLOBAL_EXERCISES.filter(row => ["LEG", "GLUTES"].includes(row.category)).map(row => row.name).sort()
    );
    for (const row of rows) {
      const entry = catalogExercise(row.name)!;
      expect(row.category).toBe(entry.category);
      expect(row.description).toBe(entry.description);
      expect(row.movementFocus).toBe(entry.movementFocus ?? null);
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
});
