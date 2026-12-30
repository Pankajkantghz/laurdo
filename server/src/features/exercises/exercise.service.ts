import { freeExerciseDbDisplayNames } from "../../constants/free-exercise-db-display-names.js";
import { exerciseMetadata } from "../../constants/exercise-metadata.js";
import { exerciseGuides } from "../../constants/exercise-guides.js";
import { freeExerciseDbGuides } from "../../constants/free-exercise-db-guides.js";
import { catalogExercise, exerciseAliases } from "../../constants/exercise-catalog.js";
import type {
  Exercise,
  MovementFocus,
  MuscleCategory,
  Prisma,
} from "../../generated/prisma/client.js";
import { ExerciseSearchIndex, type SharedExerciseSearchDocument } from "./exercise-search-index.js";
import { prisma } from "../../loaders/prisma.js";

const aliasesByName = new Map<string, string[]>();
for (const [alias, name] of Object.entries(exerciseAliases)) {
  const aliases = aliasesByName.get(name) ?? [];
  aliases.push(alias);
  aliasesByName.set(name, aliases);
}
const alternateNames = [
  ...Object.entries(exerciseAliases).map(([alias, name]) => ({ label: alias.toLowerCase(), name })),
  ...Object.entries(freeExerciseDbDisplayNames).map(([name, label]) => ({ label: label.toLowerCase(), name })),
];

function configuredSearchIndex() {
  const url = process.env.ELASTICSEARCH_URL?.trim();
  if (!url) return undefined;
  try {
    return new ExerciseSearchIndex(url, process.env.ELASTICSEARCH_EXERCISE_INDEX?.trim() || "laurdo-exercises-v1",
      process.env.ELASTICSEARCH_API_KEY?.trim());
  } catch {
    console.warn("Elasticsearch exercise configuration is invalid. Exercise search will use PostgreSQL.");
    return undefined;
  }
}

const searchIndex = configuredSearchIndex();
let searchRetryAfter = 0;

function searchDocument(row: Exercise): SharedExerciseSearchDocument {
  const enriched = exerciseWithGuide(row);
  const guide = "guide" in enriched ? enriched.guide : undefined;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    displayName: "displayName" in enriched ? enriched.displayName : undefined,
    aliases: "aliases" in enriched ? enriched.aliases : undefined,
    keywords: [row.category, ...(guide?.primaryMuscles ?? []), ...(guide?.secondaryMuscles ?? []), ...(guide?.equipment ?? [])],
  };
}

export async function refreshSharedExerciseSearch() {
  if (!searchIndex) return;
  try {
    const rows = await prisma.exercise.findMany({ where: { userId: null } });
    await searchIndex.indexCatalog(rows.map(searchDocument));
    searchRetryAfter = 0;
    console.log(`Elasticsearch indexed ${rows.length} shared exercises.`);
  } catch {
    console.warn("Could not refresh the Elasticsearch exercise index. PostgreSQL search remains available.");
  }
}

export async function indexSharedExercise(row: Exercise) {
  if (!searchIndex || row.userId !== null) return;
  try {
    await searchIndex.upsert([searchDocument(row)]);
  } catch {
    console.warn("Could not add a shared exercise to Elasticsearch. It remains searchable in PostgreSQL.");
  }
}

async function searchSharedExercises(query: string | undefined) {
  if (!searchIndex || !query || query.length < 3 || Date.now() < searchRetryAfter) return [];
  try {
    return await searchIndex.search(query);
  } catch {
    searchRetryAfter = Date.now() + 30_000;
    console.warn("Elasticsearch exercise search is unavailable. Using PostgreSQL.");
    return [];
  }
}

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
  exerciseWithGuide(await prisma.exercise.create({
    data: {
      userId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      category: input.category ?? catalogExercise(input.name)?.category ?? "OTHER",
      movementFocus: input.movementFocus ?? catalogExercise(input.name)?.movementFocus ?? "OTHER",
    },
  }));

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

  const query = q?.toLowerCase();
  const aliasMatches = query ? [...new Set(alternateNames
    .filter(({ label }) => label.includes(query))
    .map(({ name }) => name))] : [];
  const elasticIds = scope === "custom" ? [] : await searchSharedExercises(q);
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
                ...(elasticIds.length ? [{ userId: null, id: { in: elasticIds } }] : []),
                { name: { contains: q, mode: "insensitive" } },
                { description: { contains: q, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });

  const exercises = rows.map(exerciseWithGuide);
  if (elasticIds.length) {
    const ranks = new Map(elasticIds.map((id, rank) => [id, rank]));
    const exactMatch = (item: typeof exercises[number]) => Number(
      [item.name, ...("displayName" in item ? [item.displayName, ...item.aliases] : [])]
        .some(name => name.toLowerCase() === query),
    );
    exercises.sort((a, b) => exactMatch(b) - exactMatch(a)
      || (ranks.get(a.id) ?? ranks.size) - (ranks.get(b.id) ?? ranks.size));
  }
  return exercises;
};

function exerciseWithGuide(row: Exercise) {
  const canonical = catalogExercise(row.name);
  if (!canonical) return row;
  const guide = exerciseGuides[canonical.name] ?? freeExerciseDbGuides[canonical.name];
  const metadata = exerciseMetadata(canonical);
  return {
    ...row,
    canonicalName: canonical.name,
    displayName: freeExerciseDbDisplayNames[canonical.name] ?? row.name,
    ...((guide || metadata) ? { guide: { ...guide, ...metadata } } : {}),
    aliases: aliasesByName.get(canonical.name) ?? [],
  };
}
