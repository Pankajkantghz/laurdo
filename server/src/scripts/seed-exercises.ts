import { prisma } from "../loaders/prisma.js";
import { syncExerciseCatalog } from "../features/exercises/exercise-catalog.service.js";

syncExerciseCatalog(prisma, undefined, true)
  .then(result => console.log(`Exercise catalog ready: ${result.total} shared exercises; ${result.repaired} classifications repaired.`))
  .catch(error => { console.error("Exercise catalog sync failed:", error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
