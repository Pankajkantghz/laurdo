import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { syncExerciseCatalog } from "../src/features/exercises/exercise-catalog.service";
import { GLOBAL_EXERCISES } from "../src/constants/exercise-catalog";

// Explicit opt-in, and a guard against running fixtures against the main DB.
const url = process.env.LOCAL_CATALOG_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
suite("catalog against an isolated local PostgreSQL database", () => {
  const parsed = new URL(url ?? "postgresql://localhost/laurdo_catalog_local");
  if (!["127.0.0.1", "localhost"].includes(parsed.hostname) || parsed.pathname !== "/laurdo_catalog_local") throw new Error("Use the isolated local catalog database only");
  const pool = new Pool({ connectionString: url });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  const userId = randomUUID();
  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect(); await pool.end();
  });
  it("seeds repeatably and repairs old exercise categories without changing IDs", async () => {
    await prisma.user.create({ data: { id: userId, email: `catalog-${userId}@example.invalid`, name: "Catalog test", passwordHash: "not-a-real-password" } });
    const arm = await prisma.exercise.create({ data: { userId, name: "Barbell Bicep Curl", category: "BICEPS_TRICEPS" } });
    const glute = await prisma.exercise.create({ data: { userId, name: "Hip Thrust", category: "LEG" } });
    const unknown = await prisma.exercise.create({ data: { userId, name: "Unknown local fixture", category: "OTHER" } });
    const first = await syncExerciseCatalog(prisma);
    expect(first.total).toBe(GLOBAL_EXERCISES.length);
    expect((await prisma.exercise.findUniqueOrThrow({ where: { id: arm.id } })).category).toBe("BICEPS");
    expect((await prisma.exercise.findUniqueOrThrow({ where: { id: glute.id } })).category).toBe("GLUTES");
    expect((await prisma.exercise.findUniqueOrThrow({ where: { id: unknown.id } })).category).toBe("OTHER");
    const count = await prisma.exercise.count({ where: { userId: null } });
    await syncExerciseCatalog(prisma);
    expect(await prisma.exercise.count({ where: { userId: null } })).toBe(count);
    expect(count).toBe(GLOBAL_EXERCISES.length);
  }, 120000);
  it("stores missing weight separately from explicit bodyweight", async () => {
    const bench = await prisma.exercise.findFirstOrThrow({ where: { userId: null, name: "Barbell Bench Press" } });
    const workout = await prisma.workout.create({ data: {
      userId, title: "Optional weight fixture", status: "COMPLETED", scheduledAt: new Date(),
      workoutExercises: { create: [
        { exerciseId: bench.id, exerciseName: bench.name, sets: 3, reps: 8, weight: null },
        { exerciseId: bench.id, exerciseName: bench.name, sets: 2, reps: 10, weight: null, isBodyweight: true },
      ] },
    }, include: { workoutExercises: true } });
    expect(workout.workoutExercises.every(item => item.weight === null)).toBe(true);
    expect(workout.workoutExercises.filter(item => item.isBodyweight)).toHaveLength(1);
  });

});
