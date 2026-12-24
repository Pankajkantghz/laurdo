import { approved } from "./reviewed-data.js";
// Only reviewed releases belong here. Raw imports are never loaded by the API.
import type { SeedExercise } from "./exercise-catalog.js";
import type { ExerciseGuide } from "./exercise-guides.js";

export interface ReviewedExercise {
  sourceId: string;
  reviewedBy: string;
  reviewedOn: string;
  contentApproved: true;
  animationApproved: true;
  exercise: SeedExercise;
  guide: ExerciseGuide;
  metadata: {
    movementPattern: string;
    environments: string[];
    mechanics: "Compound" | "Isolation";
    trackingType: "weight" | "duration" | "repetitions" | "distance";
    laterality: string;
    commonMistakes: string[];
    safetyInstructions: string[];
    slug: string;
  };
}

export const reviewedExercises = approved;
export const reviewedByName = new Map(reviewedExercises.map(entry => [entry.exercise.name, entry]));
const sources = new Set<string>();
for (const entry of reviewedExercises) {
  if (entry.contentApproved !== true || entry.animationApproved !== true ||
      !entry.reviewedBy.trim() || !entry.sourceId.trim() || sources.has(entry.sourceId) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(entry.reviewedOn) ||
      !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(entry.metadata.slug) ||
      !entry.metadata.environments.length || !entry.metadata.safetyInstructions.length ||
      !entry.metadata.commonMistakes.length || !entry.exercise.description.trim() ||
      !entry.guide.equipment.length || !entry.guide.primaryMuscles.length ||
      entry.guide.instructions.length !== 3 || entry.guide.instructions.some(step => !step.trim()))
    throw Error("Incomplete or repeated exercise review for " + entry.sourceId);
  sources.add(entry.sourceId);
}
