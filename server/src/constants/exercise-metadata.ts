import { reviewedByName } from "./reviewed-exercises.js";
import { absMetadata } from "./abs-metadata.js";
import { forearmsMetadata } from "./forearms-metadata.js";
import { tricepsMetadata } from "./triceps-metadata.js";
import { bicepsMetadata } from "./biceps-metadata.js";
import { legMetadata } from "./leg-metadata.js";
import { backMetadata } from "./back-metadata.js";
import { chestMetadata } from "./chest-metadata.js";
import { shoulderMetadata } from "./shoulder-metadata.js";
import { freeExerciseDbCatalogNames } from "./free-exercise-db-catalog.js";
import type { SeedExercise } from "./exercise-catalog.js";

const providers = { CHEST: chestMetadata, SHOULDER: shoulderMetadata, BACK: backMetadata, LEG: legMetadata, GLUTES: legMetadata, BICEPS: bicepsMetadata, TRICEPS: tricepsMetadata, FOREARMS: forearmsMetadata, ABS: absMetadata };
type CatalogCategory = keyof typeof providers;
export type CatalogScope = CatalogCategory | "LEGS";

export function inCatalogScope(category: string, scope?: CatalogScope) {
  if (scope === "LEGS") return category === "LEG" || category === "GLUTES";
  return !scope || category === scope;
}

export function hasMetadata(category: string): category is CatalogCategory {
  return Object.hasOwn(providers, category);
}

export function exerciseMetadata({ name, category }: SeedExercise) {
  if (freeExerciseDbCatalogNames.has(name)) return undefined;
  const reviewed = reviewedByName.get(name);
  if (reviewed) return {
    ...reviewed.metadata, source: "Free Exercise DB (Unlicense) / Laurdo",
    verificationStatus: "REVIEWED", animationUrl: `/exercises/${reviewed.metadata.slug}.webp`,
  };
  return hasMetadata(category) ? providers[category](name) : undefined;
}
