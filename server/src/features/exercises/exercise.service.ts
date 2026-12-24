import { freeExerciseDbDisplayNames } from "../../constants/free-exercise-db-display-names.js";
import { exerciseMetadata } from "../../constants/exercise-metadata.js";
import { exerciseGuides } from "../../constants/exercise-guides.js";
import { freeExerciseDbGuides } from "../../constants/free-exercise-db-guides.js";
import { catalogExercise, exerciseAliases } from "../../constants/exercise-catalog.js";
import {
  MovementFocus,
  MuscleCategory,
  Prisma,
} from "../../generated/prisma/client.js";
import { prisma } from "../../loaders/prisma.js";

export interface ListExercisesParams {
  userId?: string;
  q?: string;
  category?: MuscleCategory;
  movementFocus?: MovementFocus;
  scope?: "all" | "global" | "custom";
}

export interface CreateCustomExerciseInput {
  name: string;
  description?: string;
  category?: MuscleCategory;
  movementFocus?: MovementFocus;
}

export const createCustomExercise = async (
  userId: string,
  input: CreateCustomExerciseInput,
) =>
  prisma.exercise.create({
    data: {
      userId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category ?? catalogExercise(input.name)?.category ?? "OTHER",
      movementFocus: input.movementFocus ?? catalogExercise(input.name)?.movementFocus ?? "OTHER",
    },
  });

export const listExercises = async (params: ListExercisesParams) => {
  const { userId, q, category, movementFocus, scope = "all" } = params;

  const ownershipFilter: Prisma.ExerciseWhereInput =
    scope === "global"
      ? { userId: null }
      : scope === "custom"
        ? userId
          ? { userId }
          : { id: "__none__" }
        : userId
          ? { OR: [{ userId: null }, { userId }] }
          : { userId: null };

  const aliasMatches = q ? Object.entries(exerciseAliases)
    .filter(([alias]) => alias.toLowerCase().includes(q.toLowerCase()))
    .map(([, name]) => name) : [];
  if (q) {
    for (const [name, label] of Object.entries(freeExerciseDbDisplayNames)) {
      if (label.toLowerCase().includes(q.toLowerCase())) aliasMatches.push(name);
    }
  }
  const rows = await prisma.exercise.findMany({
    where: {
      AND: [
        ownershipFilter,
        category ? { category } : {},
        movementFocus ? { movementFocus } : {},
        q
          ? {
              OR: [
                { userId: null, name: { in: aliasMatches } },
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  return rows.map(row => {
    if (row.userId !== null) return row;
    const canonical = catalogExercise(row.name);
    if (!canonical) return row;
    const guide = exerciseGuides[canonical.name] ?? freeExerciseDbGuides[canonical.name];
    const metadata = exerciseMetadata(canonical);
    return {
      ...row,
      displayName: freeExerciseDbDisplayNames[canonical.name] ?? row.name,
      ...((guide || metadata) ? { guide: { ...guide, ...metadata } } : {}),
      aliases: Object.keys(exerciseAliases).filter(alias => exerciseAliases[alias] === canonical.name),
    };
  });
};
