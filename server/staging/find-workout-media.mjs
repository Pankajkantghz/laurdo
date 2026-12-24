import { readFileSync } from "node:fs";
import { catalogExercise, normalizeExerciseName } from "../dist/constants/exercise-catalog.js";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const [exercises, licenses] = process.argv.slice(2);
if (!exercises || !licenses) throw Error("Pass the Wger exercise and licence index JSON files.");
const index = read(exercises);
if (index.next || index.results.length !== index.count) throw Error("Use a complete Wger exercise index.");
const approved = new Map(read(licenses).results
  .filter(row => /^https?:\/\/creativecommons\.org\/(?:licenses\/by(?:-sa)?\/[1-4]\.0|publicdomain\/zero\/1\.0)\//.test(row.url))
  .map(row => [row.id, row.url]));
const report = read(new URL("./workout-media-report.json", import.meta.url));
const remaining = new Map(report.filter(row => row.preview === "Laurdo GIF")
  .map(row => [normalizeExerciseName(row.exercise), row]));
const suggestions = [];
for (const row of index.results) {
  const sourceName = row.translations.find(translation => translation.language === 2)?.name;
  if (!sourceName) continue;
  const match = catalogExercise(sourceName)?.name ?? sourceName;
  const exercise = remaining.get(normalizeExerciseName(match));
  if (!exercise) continue;
  const video = row.videos.filter(item => approved.has(item.license) && item.license_author?.trim()
    && item.video.startsWith("https://wger.de/media/"));
  const images = row.images.filter(item => item.is_ai_generated === false
    && approved.has(item.license) && item.license_author?.trim() && item.image.startsWith("https://wger.de/media/"));
  if (video.length || images.length > 1) {
    suggestions.push({ ...exercise, sourceName, sourceId: row.id,
      videos: video.map(item => item.id), photos: images.map(item => item.id) });
  }
}
suggestions.sort((a,b) => a.category.localeCompare(b.category) || a.exercise.localeCompare(b.exercise));
console.log(JSON.stringify({ scanned: remaining.size, suggestions }, null, 2));
