import { reviewedExercises } from "../dist/constants/reviewed-exercises.js";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { catalogExercise, normalizeExerciseName } from "../dist/constants/exercise-catalog.js";

export const digest = value => createHash("sha256").update(value).digest("hex");
export const snapshot = "92bc8e1dc8f083023edfdf3e10eae7e829e9f64d3d3631d7d268b438b38dc248";
const approvedNames = new Map(reviewedExercises.map(r => [r.sourceId, r.exercise.name]));
const mappings = new Map(Object.entries(JSON.parse(readFileSync(
  new URL("./free-exercise-db/mappings.json", import.meta.url), "utf8"))));
export const reviewGroups = {
  chest: ["chest"],
  shoulders: ["shoulders"],
  back: ["lats", "middle back", "lower back", "traps"],
  "legs-glutes": ["quadriceps", "hamstrings", "glutes", "calves", "adductors", "abductors"],
  biceps: ["biceps"],
  triceps: ["triceps"],
  forearms: ["forearms"],
  "core-abs": ["abdominals"],
  neck: ["neck"],
};
export const reviews = new Map();
for (const group of Object.keys(reviewGroups)) {
  const file = new URL(`./free-exercise-db/${group}.json`, import.meta.url);
  for (const [id, decision] of Object.entries(JSON.parse(readFileSync(file, "utf8")))) {
    if (reviews.has(id)) throw Error("Repeated source review: " + id);
    reviews.set(id, decision);
  }
}
const ambiguous = new Set(["Cable Chest Press", "Calf Press"]);
const text = z.string().trim().min(1);
const records = z.array(z.object({
  id: text, name: text, category: text, force: text, level: text, mechanic: text,
  equipment: text, primaryMuscles: z.array(text).min(1), secondaryMuscles: z.array(text),
  instructions: z.array(z.string().trim()),
})).min(1);

export function localUrl(value, env) {
  const url = new URL(value);
  if (env === "production" || !["postgres:", "postgresql:"].includes(url.protocol)
      || url.host !== "127.0.0.1:5544" || url.pathname !== "/laurdo_catalog_local" || url.search || url.hash)
    throw Error("Only the isolated Laurdo local database is supported");
  return url.href;
}

function canonical(name) {
  return normalizeExerciseName(catalogExercise(name)?.name ?? name);
}

export function plan(input, existing) {
  const shared = new Map();
  for (const row of existing) {
    if (row.user_id !== null) continue;
    const key = canonical(row.name);
    if (shared.has(key)) throw Error("Conflicting shared IDs for " + row.name);
    shared.set(key, row);
  }
  const seen = new Set(), instructions = new Map(), names = new Map();
  return records.parse(input).map(record => {
    const { id, name, equipment, primaryMuscles } = record;
    const key = normalizeExerciseName(name);
    if (!key || seen.has(id)) throw Error("Invalid or repeated source ID " + id);
    seen.add(id);
    const steps = record.instructions.filter(Boolean);
    const signature = JSON.stringify([equipment, primaryMuscles, steps]);
    const review = reviews.get(id);
    const duplicate = review?.duplicateOf ?? (steps.length && instructions.get(signature));
    if (steps.length && !duplicate) instructions.set(signature, id);
    const conflict = names.has(key);
    names.set(key, id);
    const target = approvedNames.get(id) ?? (review?.route === "map" ? review.title : mappings.get(name) ?? name);
    const match = shared.get(canonical(target));
    if ((review?.route === "map" || mappings.has(name)) && !catalogExercise(target)) throw Error("Unknown target " + target);
    const base = { id, name, record, exercise_id: null, duplicate_of: null, target: null };
    if (duplicate) return { ...base, state: "duplicate", duplicate_of: duplicate };
    if (!steps.length) return { ...base, state: "incomplete" };
    if (review?.route === "hold") return { ...base, state: "conflict" };
    if (conflict || ambiguous.has(name)) return { ...base, state: "conflict", target: match?.name ?? null };
    if (match) return { ...base, state: "mapped", exercise_id: match.id, target: match.name };
    if (catalogExercise(target)) return { ...base, state: "conflict", target: catalogExercise(target).name };
    return { ...base, state: "pending" };
  });
}

// Full-body movements share the decision made in their muscle group.
export const fullBodyFamilies = new Map();
const families = JSON.parse(readFileSync(new URL("./free-exercise-db/full-body.json", import.meta.url), "utf8"));
for (const [family, ids] of Object.entries(families)) {
  for (const id of ids) {
    if (fullBodyFamilies.has(id)) throw Error("Repeated full-body movement: " + id);
    fullBodyFamilies.set(id, family);
  }
}

export function checkCoverage(rows) {
  const ids = new Set(rows.map(row => row.id));
  for (const id of [...reviews.keys(), ...fullBodyFamilies.keys()]) {
    if (!ids.has(id)) throw Error("Unknown review ID: " + id);
  }
  const names = new Map(rows.map(row => [normalizeExerciseName(row.name), row.id]));
  for (const row of rows) {
    if (row.state !== "pending") continue;
    const title = reviews.get(row.id)?.title?.trim();
    if (!title) throw Error("Missing proposed name: " + row.id);
    const key = normalizeExerciseName(title);
    if ((names.has(key) && names.get(key) !== row.id) || catalogExercise(title)) {
      throw Error("Conflicting proposed name: " + title);
    }
    names.set(key, row.id);
  }
}
