import { catalogExercise } from "../constants/exercise-catalog.js";
import {
  MovementFocus,
  MuscleCategory,
  Prisma,
} from "../generated/prisma/client.js";
import { prisma } from "../loaders/prisma.js";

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

  return prisma.exercise.findMany({
    where: {
      AND: [
        ownershipFilter,
        category ? { category } : {},
        movementFocus ? { movementFocus } : {},
        q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
};
