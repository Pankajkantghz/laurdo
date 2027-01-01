import { prisma } from "../../loaders/prisma";
import { WorkoutError } from "./workout-error.js";
import type { ActivityType } from "../../generated/prisma/client.js";
import { estimateActivityCalories, isGpsSport, validateActivityVariant } from "../runs/gps-activities.js";

const validateCompletionDate = (status: string | undefined, scheduledAt: Date) => {
  if (status === "COMPLETED" && scheduledAt.getTime() > Date.now()) {
    throw new WorkoutError("Future workouts cannot be completed. Choose the current time or an earlier date and time, or save as Scheduled.");
  }
};


const validateActivity = (type: string, variant: string | null | undefined, status: string, distance: number | null | undefined, duration: number | null | undefined) => {
  validateActivityVariant(type, variant);
  if (status !== "COMPLETED" || type === "GYM") return;
  if (!duration) throw new WorkoutError("Enter a duration for this activity.");
  if ((isGpsSport(type) || type === "ROWING") && variant !== "indoor" && !distance) throw new WorkoutError("Enter a distance for this activity.");
};

export interface WorkoutExerciseInput {
  isCompleted?: boolean;
  exerciseId: string;
  sets: number;
  reps: number;
  measurementType?: "REPS" | "TIME";
  weight?: number | null;
  isBodyweight?: boolean;
  setEntries?: { reps: number; weight?: number | null; isBodyweight?: boolean; isCompleted?: boolean }[];
  restSeconds?: number | null;
  notes?: string | null;
  sortOrder?: number;
}

export interface CreateWorkoutInput {
  status?: "PENDING" | "COMPLETED" | "CANCELLED";
  wasScheduled?: boolean;
  userId: string;
  title: string;
  scheduledAt: Date;
  activityType?: ActivityType;
  activityVariant?: string | null;
  distanceKm?: number | null;
  durationSeconds?: number | null;
  comments?: string | null;
  exercises: WorkoutExerciseInput[];
}

export interface UpdateWorkoutInput {
  title?: string;
  scheduledAt?: Date;
  status?: "PENDING" | "COMPLETED" | "CANCELLED";
  wasScheduled?: boolean;
  activityType?: ActivityType;
  activityVariant?: string | null;
  distanceKm?: number | null;
  durationSeconds?: number | null;
  comments?: string | null;
  exercises?: WorkoutExerciseInput[];
}

const resolveWorkoutExercises = async (
  userId: string,
  exercises: WorkoutExerciseInput[],
) => {
  const exerciseIds = [
    ...new Set(
      exercises.map((exercise) => exercise.exerciseId),
    ),
  ];

  const catalogExercises = exerciseIds.length
    ? await prisma.exercise.findMany({
        where: {
          id: { in: exerciseIds },
          OR: [{ userId: null }, { userId }],
        },
        select: { id: true, name: true },
      })
    : [];

  if (catalogExercises.length !== exerciseIds.length) return null;

  const namesById = new Map(
    catalogExercises.map((exercise) => [exercise.id, exercise.name]),
  );

  return exercises.map((exercise, index) => {
    const setEntries = exercise.setEntries?.map(set => ({
      reps: set.reps,
      weight: !set.weight ? null : set.weight,
      isBodyweight: set.isBodyweight ?? false,
      isCompleted: set.isCompleted ?? false,
    }));
    const workingSets = setEntries?.length ? setEntries : undefined;
    const weights = workingSets?.filter(set => set.weight != null).map(set => set.weight!) ?? [];
    return {
      exerciseId: exercise.exerciseId,
      exerciseName: namesById.get(exercise.exerciseId)!,
      sets: workingSets?.length ?? exercise.sets,
      reps: workingSets?.length ? Math.round(workingSets.reduce((sum, set) => sum + set.reps, 0) / workingSets.length) : exercise.reps,
      measurementType: exercise.measurementType ?? "REPS",
      weight: workingSets?.length ? weights.length ? Math.max(...weights) : null : !exercise.weight ? null : exercise.weight,
      isBodyweight: workingSets?.length ? workingSets.every(set => set.isBodyweight) : exercise.isBodyweight ?? false,
      ...(workingSets ? { setEntries: workingSets } : {}),
      restSeconds: exercise.restSeconds,
      notes: exercise.notes?.trim() || null,
      sortOrder: exercise.sortOrder ?? index,
      isCompleted: workingSets?.length ? workingSets.every(set => set.isCompleted) : exercise.isCompleted ?? false,
    };
  });
};

const workoutDetails = {
  workoutExercises: {
    orderBy: { sortOrder: "asc" as const },
    include: { exercise: true },
  },
};

export const createWorkout = async (input: CreateWorkoutInput) => {
  validateCompletionDate(input.status, input.scheduledAt);
  const activityType = input.activityType ?? "GYM";
  validateActivity(activityType, input.activityVariant, input.status ?? "PENDING", input.distanceKm, input.durationSeconds);
  const exercises = await resolveWorkoutExercises(input.userId, input.exercises);
  if (!exercises) return null;

  const athlete = input.status === "COMPLETED" && isGpsSport(activityType) ? await prisma.user.findUnique({ where: { id: input.userId }, select: { weightKg: true } }) : null;
  return prisma.workout.create({
    data: {
      userId: input.userId,
      title: input.title,
      status: input.status,
      wasScheduled: input.wasScheduled ?? false,
      scheduledAt: input.scheduledAt,
      activityType: input.activityType,
      activityVariant: input.activityVariant,
      estimatedCalories: estimateActivityCalories(activityType, input.activityVariant, input.durationSeconds, athlete?.weightKg),
      distanceKm: input.distanceKm,
      durationSeconds: input.durationSeconds,
      comments: input.comments,
      workoutExercises: { create: exercises },
    },
    include: workoutDetails,
  });
};

export const getWorkoutsForUser = async (
  userId: string,
  status: "PENDING" | "COMPLETED" | "CANCELLED" = "PENDING",
) => {
  const workouts = await prisma.workout.findMany({
    where: { userId, status },
    orderBy: { scheduledAt: "asc" },
    include: workoutDetails,
  });
  const runIds = workouts.filter(workout => isGpsSport(workout.activityType)).map(workout => workout.id);
  const trackedRuns = runIds.length ? await prisma.run.findMany({
    where: { userId, id: { in: runIds }, trackingId: { not: null } },
    select: { id: true },
  }) : [];
  const trackedIds = new Set(trackedRuns.map(run => run.id));
  return workouts.map(workout => ({ ...workout, hasRoute: trackedIds.has(workout.id) }));
};

export const getWorkoutForUser = async (userId: string, workoutId: string) => {
  const workout = await prisma.workout.findFirst({
    where: { id: workoutId, userId },
    include: workoutDetails,
  });
  if (!workout || !isGpsSport(workout.activityType)) return workout;
  const track = await prisma.run.findFirst({
    where: { id: workoutId, userId, trackingId: { not: null } },
    select: { maxSpeedKmh: true, elevationM: true },
  });
  return { ...workout, hasRoute: Boolean(track), ...track };
};

export const updateWorkoutForUser = async (
  userId: string,
  workoutId: string,
  input: UpdateWorkoutInput,
) => {
  const exercises =
    input.exercises === undefined
      ? undefined
      : await resolveWorkoutExercises(userId, input.exercises);
  if (exercises === null) return { kind: "invalid_exercises" as const };

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workout.findFirst({
      where: { id: workoutId, userId },
      select: { id: true, status: true, scheduledAt: true, activityType: true, activityVariant: true, distanceKm: true, durationSeconds: true },
    });
    if (!existing) return { kind: "not_found" as const };
    const activityType = input.activityType ?? existing.activityType;
    const activityVariant = input.activityVariant !== undefined ? input.activityVariant : activityType === existing.activityType ? existing.activityVariant : null;
    const status = input.status ?? existing.status;
    const durationSeconds = input.durationSeconds === undefined ? existing.durationSeconds : input.durationSeconds;
    validateCompletionDate(status, input.scheduledAt ?? existing.scheduledAt);
    validateActivity(activityType, activityVariant, status, input.distanceKm === undefined ? existing.distanceKm : input.distanceKm, durationSeconds);
    const activityChanged = activityType !== existing.activityType || activityVariant !== existing.activityVariant;
    if (activityChanged && (activityType !== existing.activityType || activityVariant === "indoor")) {
      const track = await tx.run.findFirst({ where: { id: workoutId, userId, trackingId: { not: null } }, select: { id: true } });
      if (track) throw new WorkoutError("A GPS recording must keep its original sport and outdoor tracking mode.");
    }
    const refreshEstimate = activityChanged || status !== existing.status || durationSeconds !== existing.durationSeconds;
    const athlete = refreshEstimate && status === "COMPLETED" && isGpsSport(activityType)
      ? await tx.user.findUnique({ where: { id: userId }, select: { weightKg: true } }) : null;

    const updateData = {
      title: input.title,
      scheduledAt: input.scheduledAt,
      status: input.status,
      wasScheduled: input.wasScheduled,
      activityType: input.activityType,
      activityVariant,
      estimatedCalories: refreshEstimate ? estimateActivityCalories(activityType, activityVariant, durationSeconds, athlete?.weightKg) : undefined,
      distanceKm: input.distanceKm,
      durationSeconds: input.durationSeconds,
      comments: input.comments,
    };
    await tx.workout.update({ where: { id: workoutId }, data: updateData });
    // Preserve compatibility with older run records linked by their UUID.
    await tx.run.updateMany({ where: { id: workoutId, userId }, data: {
      ...(input.distanceKm != null ? { distanceKm: input.distanceKm } : {}),
      ...(input.durationSeconds != null ? { durationSeconds: input.durationSeconds } : {}),
      ...(input.scheduledAt ? { ranAt: input.scheduledAt } : {}),
    } });

    if (exercises !== undefined) {
      await tx.workoutExercise.deleteMany({ where: { workoutId } });
      if (exercises.length > 0) {
        await tx.workoutExercise.createMany({
          data: exercises.map((exercise) => ({ workoutId, ...exercise })),
        });
      }
    }

    const workout = await tx.workout.findUnique({
      where: { id: workoutId },
      include: workoutDetails,
    });
    return { kind: "ok" as const, workout };
  });
};

export const deleteWorkoutForUser = (userId: string, workoutId: string) => prisma.$transaction(async (tx) => {
  const result = await tx.workout.deleteMany({ where: { id: workoutId, userId } });
  if (result.count) await tx.run.deleteMany({ where: { id: workoutId, userId } });
  return result.count > 0;
});
