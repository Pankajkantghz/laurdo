import { createHash } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FREE_EXERCISE_DB_CATALOG, GLOBAL_EXERCISES } from "../dist/constants/exercise-catalog.js";

const root = new URL("../../", import.meta.url);
const read = path => readFileSync(new URL(path, root));
const json = path => JSON.parse(read(path));
const normalize = name => name.trim().toLowerCase();
const catalog = new Map([...GLOBAL_EXERCISES, ...FREE_EXERCISE_DB_CATALOG].map(exercise => [normalize(exercise.name), exercise]));
const originalMedia = json("client/src/lib/exercise-gifs.json");
const corrections = json("client/src/lib/exercise-gif-corrections.json");
const databaseFrames = json("client/src/lib/free-exercise-db-images.json");
for (const [name, slug] of Object.entries(corrections)) {
  if (!catalog.has(name) || !/^[a-z0-9-]+$/.test(slug)) throw Error("Invalid GIF correction for " + name);
  for (const extension of ["gif", "png"]) read(`client/public/exercise-corrections/${slug}.${extension}`);
}
const archive = "server/staging/media-archive/";
const checksums = new Map(read(archive + "SHA256SUMS").toString().trim().split("\n").map(line => {
  const [, hash, path] = /^([a-f0-9]{64})  ((?:catalog|draft)-gifs\/[\w.-]+\.gif)$/.exec(line);
  return [path, hash];
}));

for (const [path, expected] of checksums) {
  const actual = createHash("sha256").update(read(archive + path)).digest("hex");
  if (actual !== expected) throw Error("Archived GIF checksum failed for " + path);
}
for (const [name, exercise] of catalog) {
  const key = originalMedia[name];
  if (!key) continue;
  let gif;
  let still;
  try {
    gif = read(`client/public/exercises/${key}.gif`);
    still = read(`client/public/exercises/${key}.png`);
  } catch {
    continue;
  }
  const expected = checksums.get(`catalog-gifs/${key}.gif`);
  if (expected && createHash("sha256").update(gif).digest("hex") !== expected) {
    throw Error("App fallback differs from its archived GIF for " + exercise.name);
  }
  if (!still.length) throw Error("Empty still preview for " + exercise.name);
}

function validateMedia(path, fields) {
  const result = {};
  for (const row of json(path)) {
    const key = normalize(row.name);
    if (!catalog.has(key) || Object.hasOwn(result, key)) throw Error("Check media match for " + row.name);
    const source = new URL(row.sourceUrl);
    const license = new URL(row.licenseUrl);
    if (source.protocol !== "https:" || !["wger.de", "commons.wikimedia.org", "upload.wikimedia.org"].includes(source.hostname)
      || !row.creator?.trim() || !row.changes?.trim()
      || !(row.license === "Public domain" && license.hostname === "commons.wikimedia.org"
        || /^CC (BY(?:-SA)?|0) [1-4]\.0$/.test(row.license) && license.hostname === "creativecommons.org")) {
      throw Error("Check source and licence for " + row.name);
    }
    for (const [field, extension] of Object.entries(fields)) {
      const url = row[field];
      if (!/^\/movement\/(?:[\w-]+\/)*[\w.-]+$/.test(url) || !url.endsWith(extension)
        || !read("client/public" + url).length) throw Error("Invalid " + field + " for " + row.name);
    }
    result[key] = row;
  }
  return result;
}

const photos = validateMedia("client/public/movement/photo-pairs/credits.json", { pairUrl: ".webp", thumbnailUrl: ".webp" });
const videos = validateMedia("client/public/movement/credits.json", { animationUrl: ".webm", fallbackUrl: ".mp4", thumbnailUrl: ".webp" });
const choices = [...catalog].map(([key, exercise]) => ({
  exercise: exercise.name,
  category: exercise.category,
  preview: databaseFrames[key] ? "Free Exercise DB frames" : photos[key] ? "Licensed photo pair" : videos[key] ? "Licensed video" : originalMedia[key] ? "Laurdo GIF" : "No preview available",
  source: databaseFrames[key] ? "https://yuhonas.github.io/free-exercise-db/" : (photos[key] ?? videos[key])?.sourceUrl ?? "",
  fallback: corrections[key] ? `/exercise-corrections/${corrections[key]}.gif` : originalMedia[key] ? `/exercises/${originalMedia[key]}.gif` : null,
}));

function writeIfChanged(path, data) {
  try {
    if (read(path).toString() === data) return false;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const file = fileURLToPath(new URL(path, root));
  const pending = file + "." + process.pid + ".tmp";
  writeFileSync(pending, data, { flag: "wx" });
  renameSync(pending, file);
  return true;
}

const stringify = value => JSON.stringify(value, null, 2) + "\n";
const outputs = [
  ["client/src/lib/exercise-photo-pairs.json", stringify(photos)],
  ["client/src/lib/licensed-exercise-media.json", stringify(videos)],
  ["server/staging/workout-media-report.json", stringify(choices)],
];
const updated = outputs.filter(([path, data]) => writeIfChanged(path, data)).length;
const counts = {};
for (const { preview } of choices) counts[preview] = (counts[preview] ?? 0) + 1;
console.log({ exercises: catalog.size, archivedGifsVerified: checksums.size, ...counts, updatedFiles: updated });
