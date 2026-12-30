import type { Express } from "express";
import { initExpress } from "./express";
import { refreshSharedExerciseSearch } from "../features/exercises/exercise.service.js";
import { syncExerciseCatalog } from "../features/exercises/exercise-catalog.service.js";
import { prisma, connectDatabase } from "./prisma";

export const initLoaders = async (app: Express): Promise<void> => {
  await connectDatabase();
  const catalog = await syncExerciseCatalog(prisma, undefined, true);
  console.log(`Exercise catalog ready: ${catalog.total} shared exercises; ${catalog.repaired} classifications repaired.`);
  initExpress(app);
  void refreshSharedExerciseSearch();
};
