import { reviewedByName } from "../../constants/reviewed-exercises.js";
import { exerciseMetadata, hasMetadata, inCatalogScope, type CatalogScope } from "../../constants/exercise-metadata.js";
import { exerciseGuides } from "../../constants/exercise-guides.js";
import type { PrismaClient } from "../../generated/prisma/client.js";
import { FREE_EXERCISE_DB_CATALOG, GLOBAL_EXERCISES, catalogExercise, normalizeExerciseName } from "../../constants/exercise-catalog.js";
import { freeExerciseDbCatalogNames } from "../../constants/free-exercise-db-catalog.js";

// The transaction lock prevents concurrent API workers from inserting duplicate
// global rows (Postgres treats NULL user IDs as distinct in the unique index).
export const syncExerciseCatalog = (prisma: PrismaClient, scope?: CatalogScope, includeFreeExerciseDb = false) => prisma.$transaction(async tx => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(73182026)`;
  const existing = await tx.exercise.findMany({ select: { id: true, name: true, description: true, userId: true, category: true, movementFocus: true } });
  const source = includeFreeExerciseDb ? [...GLOBAL_EXERCISES, ...FREE_EXERCISE_DB_CATALOG] : GLOBAL_EXERCISES;
  const targets = source.filter(item => inCatalogScope(item.category, scope));
  const globals = new Map<string, typeof existing[number]>();
  for (const row of existing) {
    if (row.userId !== null) continue;
    const known = catalogExercise(row.name);
    if (scope && (!known || !inCatalogScope(known.category, scope))) continue;
    const key = normalizeExerciseName(known && hasMetadata(known.category) ? known.name : row.name);
    if (known && hasMetadata(known.category) && globals.has(key)) {
      throw new Error(`Conflicting shared ${known.category.toLowerCase()} exercises for ${known.name}. Review IDs before seeding.`);
    }
    globals.set(key, row);
  }

  let inserted = 0;
  let updated = 0;
  for (const exercise of targets) {
    if (reviewedByName.has(exercise.name)) {
      const current = globals.get(normalizeExerciseName(exercise.name));
      if (current) {
        if (current.name !== exercise.name || current.category !== exercise.category ||
            current.description !== exercise.description || current.movementFocus !== (exercise.movementFocus ?? null))
          throw Error("Review would overwrite an existing exercise: " + exercise.name);
        continue;
      }
      await tx.exercise.create({ data: { ...exercise, movementFocus: exercise.movementFocus ?? null, userId: null } });
      inserted++;
      continue;
    }
    if (hasMetadata(exercise.category) && !freeExerciseDbCatalogNames.has(exercise.name)) {
      const guide = exerciseGuides[exercise.name];
      if (!exercise.description.trim() || !guide?.primaryMuscles.length ||
          (exercise.category === "CHEST" && !guide.primaryMuscles.includes("Pectorals")) ||
          !guide.equipment.length || guide.instructions.length !== 3 ||
          guide.instructions.some(step => !step.trim()) ||
          !exerciseMetadata(exercise)?.environments.includes("Gym")) {
        throw new Error(`Incomplete exercise guide for ${exercise.name}`);
      }
    }
    const current = globals.get(normalizeExerciseName(exercise.name));
    const data = { description: exercise.description, category: exercise.category, movementFocus: exercise.movementFocus ?? null };
    if (!current) {
      await tx.exercise.create({ data: { ...data, name: exercise.name, userId: null } });
      inserted++;
    } else if (current.description !== data.description || current.category !== data.category ||
        current.movementFocus !== data.movementFocus || (hasMetadata(exercise.category) && current.name !== exercise.name)) {
      await tx.exercise.update({ where: { id: current.id }, data: {
        ...data, ...(hasMetadata(exercise.category) ? { name: exercise.name } : {}),
      } });
      updated++;
    }
  }
  let repaired = 0;
  for (const exercise of existing.filter(item => item.userId !== null)) {
    const known = catalogExercise(exercise.name);
    if (!known || !inCatalogScope(known.category, scope)) continue;
    if (freeExerciseDbCatalogNames.has(known.name)) continue;
    if (reviewedByName.has(known.name)) continue;
    const data = {
      ...((exercise.category === "OTHER" || exercise.category === "BICEPS_TRICEPS" || (exercise.category === "LEG" && known.category === "GLUTES")) ? { category: known.category } : {}),
      ...(!exercise.movementFocus || exercise.movementFocus === "OTHER" ? { movementFocus: known.movementFocus ?? null } : {}),
    };
    if (Object.keys(data).length && (data.category || data.movementFocus)) {
      await tx.exercise.update({ where: { id: exercise.id }, data }); repaired++;
    }
  }
  return { total: targets.length, repaired, inserted, updated };
}, { maxWait: 60000, timeout: 120000 });
