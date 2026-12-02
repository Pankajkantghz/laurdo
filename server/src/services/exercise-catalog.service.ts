import type { PrismaClient } from "../generated/prisma/client.js";
import { GLOBAL_EXERCISES, catalogExercise, normalizeExerciseName } from "../constants/exercise-catalog.js";

// The transaction lock prevents concurrent API workers from inserting duplicate
// global rows (Postgres treats NULL user IDs as distinct in the unique index).
export const syncExerciseCatalog = (prisma: PrismaClient) => prisma.$transaction(async tx => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(73182026)`;
  const existing = await tx.exercise.findMany({ select: { id: true, name: true, userId: true, category: true, movementFocus: true } });
  const globals = new Map(existing.filter(item => item.userId === null).map(item => [normalizeExerciseName(item.name), item]));
  for (const exercise of GLOBAL_EXERCISES) {
    const current = globals.get(normalizeExerciseName(exercise.name));
    const data = { description: exercise.description, category: exercise.category, movementFocus: exercise.movementFocus ?? null };
    if (current) await tx.exercise.update({ where: { id: current.id }, data });
    else await tx.exercise.create({ data: { ...data, name: exercise.name, userId: null } });
  }
  let repaired = 0;
  for (const exercise of existing.filter(item => item.userId !== null)) {
    const known = catalogExercise(exercise.name);
    if (!known) continue;
    const data = {
      ...((exercise.category === "OTHER" || exercise.category === "BICEPS_TRICEPS" || (exercise.category === "LEG" && known.category === "GLUTES")) ? { category: known.category } : {}),
      ...(!exercise.movementFocus || exercise.movementFocus === "OTHER" ? { movementFocus: known.movementFocus ?? null } : {}),
    };
    if (Object.keys(data).length && (data.category || data.movementFocus)) {
      await tx.exercise.update({ where: { id: exercise.id }, data }); repaired++;
    }
  }
  return { total: GLOBAL_EXERCISES.length, repaired };
}, { maxWait: 60000, timeout: 120000 });
