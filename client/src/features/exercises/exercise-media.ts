import photoPairs from "../../lib/exercise-photo-pairs.json" with { type: "json" };
import licensed from "../../lib/licensed-exercise-media.json" with { type: "json" };
import corrections from "../../lib/exercise-gif-corrections.json" with { type: "json" };
import animations from "../../lib/exercise-gifs.json" with { type: "json" };
import freeExerciseDbImages from "../../lib/free-exercise-db-images.json" with { type: "json" };

const normalizeName = (name: string) => name.toLowerCase().replace(/[-–—\s]+/g, " ").trim();
const slugs = new Map(Object.entries(animations).map(([name, slug]) => [normalizeName(name), slug]));

function indexMedia<T>(entries: Record<string, T>) {
  const byName = new Map<string, T>();
  const bySlug = new Map<string, T>();
  for (const [name, media] of Object.entries(entries)) {
    const key = normalizeName(name);
    byName.set(key, media);
    // The animation manifest maps known catalog aliases to the same slug.
    const slug = slugs.get(key);
    if (slug && !bySlug.has(slug)) bySlug.set(slug, media);
  }
  return (name: string, canonical: string, slug: string | undefined) =>
    byName.get(name) ?? byName.get(canonical) ?? (slug ? bySlug.get(slug) : undefined);
}

const findVideo = indexMedia(licensed);
const findPhoto = indexMedia(photoPairs);
const findDatabaseImages = indexMedia(freeExerciseDbImages);
const findCorrection = indexMedia(corrections);

export function getExerciseMedia(name: string, canonicalName = name) {
  const key = normalizeName(name);
  const canonical = normalizeName(canonicalName);
  const slug = slugs.get(key) ?? slugs.get(canonical);
  const video = findVideo(key, canonical, slug);
  const photo = findPhoto(key, canonical, slug);
  const frames = findDatabaseImages(key, canonical, slug)?.images;
  const hasHuman = Boolean(video || photo || frames?.length);
  const correction = hasHuman ? undefined : findCorrection(key, canonical, slug);
  const generated = correction ? { base: `/exercise-corrections/${correction}`, corrected: true }
    : !hasHuman && slug ? { base: `/exercises/${slug}`, corrected: false }
    : undefined;

  return { video, photo, frames, hasHuman, generated };
}
