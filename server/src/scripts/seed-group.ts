import type { CatalogScope } from "../constants/exercise-metadata.js";
import { prisma } from "../loaders/prisma.js";
import { syncExerciseCatalog } from "../features/exercises/exercise-catalog.service.js";

const url = new URL(process.env.DATABASE_URL ?? "");
if (process.env.NODE_ENV === "production" || url.host !== "127.0.0.1:5544" || url.pathname !== "/laurdo_catalog_local" || url.search) {
  throw new Error("Group seed requires the isolated local catalog at 127.0.0.1:5544.");
}

async function seed(scope: CatalogScope) {
  const before = await prisma.exercise.findMany({ select: { id: true, workoutExercises: { select: { id: true } } } });
  console.log("First pass", await syncExerciseCatalog(prisma, scope));
  const repeat = await syncExerciseCatalog(prisma, scope);
  if (repeat.inserted || repeat.updated || repeat.repaired) throw new Error("Group seed was not idempotent");
  console.log("Repeat pass", repeat);
  const after = await prisma.exercise.findMany({ select: { id: true, workoutExercises: { select: { id: true } } } });
  const links = new Map(after.map(row => [row.id, new Set(row.workoutExercises.map(item => item.id))]));
  for (const row of before) {
    const ids = links.get(row.id);
    if (!ids || row.workoutExercises.some(item => !ids.has(item.id))) throw new Error("Exercise relationship changed");
  }
  console.log("Retained all original exercises and links", before.length, "total now", after.length);
}

export function runLocalSeed(scope: CatalogScope) {
  return seed(scope)
    .catch(error => { console.error(error); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
}
