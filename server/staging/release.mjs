import { reviews } from "./catalog.mjs";
import { z } from "zod";
import { catalogExercise, normalizeExerciseName } from "../dist/constants/exercise-catalog.js";
import { MuscleCategory, MovementFocus } from "../dist/generated/prisma/enums.js";

const value = z.string().trim().min(1);
const list = z.array(value).min(1);
const review = z.strictObject({
  sourceId: value, reviewedBy: value, reviewedOn: z.iso.date(),
  contentApproved: z.literal(true), animationApproved: z.literal(true),
  exercise: z.strictObject({
    name: value, description: value, category: z.enum(MuscleCategory),
    movementFocus: z.enum(MovementFocus).optional(),
  }),
  guide: z.strictObject({
    primaryMuscles: list, secondaryMuscles: list, equipment: list,
    instructions: z.tuple([value,value,value]), previewNote: value.optional(),
    difficulty: z.enum(["Beginner","Intermediate","Advanced"]),
  }),
  metadata: z.strictObject({
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    environments: z.array(z.enum(["Gym","Home","Calisthenics"])).min(1),
    mechanics: z.enum(["Compound","Isolation"]),
    trackingType: z.enum(["weight","duration","repetitions","distance"]),
    laterality: value, movementPattern: value, commonMistakes: list, safetyInstructions: list,
  }),
});

export function validateRelease(input, staged, media, readAsset) {
  const r = review.parse(input);
  const { name } = r.exercise;
  const { slug } = r.metadata;
  const route = reviews.get(r.sourceId)?.route;
  if (["hold", "duplicate", "map"].includes(route)) throw Error("Review decision blocks publication");
  if (!staged || staged.state !== "pending" || staged.id !== r.sourceId)
    throw Error("Only pending entries can be promoted");
  if (!normalizeExerciseName(name) || catalogExercise(name) || catalogExercise(staged.name))
    throw Error("Existing name or alias");
  if (r.guide.primaryMuscles.some(m=>r.guide.secondaryMuscles.includes(m)))
    throw Error("Overlapping primary and secondary muscles");
  if (media[name.toLowerCase()] !== slug || Object.values(media).filter(s=>s===slug).length !== 1)
    throw Error("Register original Laurdo artwork for this name only");
  if (!readAsset(slug+".gif").includes("NETSCAPE2.0") ||
      !readAsset(slug+".webp").includes("ANIM") ||
      readAsset(slug+".png").toString("ascii",1,4)!=="PNG")
    throw Error("Missing original animation or still");
  return r;
}
