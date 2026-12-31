import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { getExerciseMedia } from "../src/features/exercises/exercise-media.ts";

const read = path => readFileSync(new URL(path, import.meta.url));
const catalog = read("../../server/src/constants/exercise-catalog.ts").toString();
const media = JSON.parse(read("../src/lib/exercise-gifs.json"));
const localSources = existsSync(new URL("../media-source/exercises/", import.meta.url));
const localCorrections = existsSync(new URL("../media-source/exercise-corrections/", import.meta.url));

test("recorded demos take precedence over generated media, including for catalog aliases", () => {
  const canonical = getExerciseMedia("Barbell Bent-Over Row");
  assert.ok(canonical.video);
  assert.equal(canonical.generated, undefined);
  for (const name of ["Bent-Over Barbell Row", "Bent Over Barbell Row", " BENT–OVER BARBELL ROW "]) {
    const media = getExerciseMedia(name);
    assert.equal(media.video, canonical.video, name);
    assert.equal(media.generated, undefined, name);
  }
  const bench = getExerciseMedia("Flat Barbell Bench Press", "Barbell Bench Press");
  assert.ok(bench.video);
  assert.ok(bench.frames?.length);
  assert.equal(bench.generated, undefined);
});

test("real exercise photos exclude generated clips, and exercises without real media keep their fallback", () => {
  const squat = getExerciseMedia("Goblet Squat");
  assert.ok(media["goblet squat"]);
  assert.ok(squat.frames?.length);
  assert.equal(squat.generated, undefined);

  const pullUp = getExerciseMedia("Commando Pull-Up");
  assert.equal(pullUp.hasHuman, false);
  assert.deepEqual(pullUp.generated, { base: "/exercise-corrections/commando-pull-ups", corrected: true });
});

test("every catalog movement has source art and optimized playback media", { skip: !localSources && "Local media is stored in R2" }, () => {
  const names = Array.from(catalog.matchAll(/name: "([^"]+)"/g), match => match[1]);
  assert.ok(names.length > 0);
  const used = new Set();
  for (const name of names) {
    const key = media[name.toLowerCase()];
    assert.ok(key, name);
    assert.ok(!used.has(key), `Duplicate artwork for ${name}`);
    used.add(key);
    const source = `../media-source/exercises/${key}`;
    const output = `../public/exercises/${key}`;
    const gif = read(source + ".gif");
    assert.equal(gif.toString("ascii", 0, 6), "GIF89a", name);
    assert.ok(gif.includes("NETSCAPE2.0"), `Missing loop for ${name}`);
    const still = read(source + ".png");
    assert.equal(still.toString("ascii", 1, 4), "PNG", name);
    assert.equal(gif.readUInt16LE(6), still.readUInt32BE(16), name);
    assert.equal(gif.readUInt16LE(8), still.readUInt32BE(20), name);
    const thumb = read(output + ".thumb.webp");
    assert.equal(thumb.toString("ascii", 0, 4), "RIFF", name);
    assert.equal(thumb.toString("ascii", 8, 12), "WEBP", name);
    assert.equal(read(output + ".webm").toString("hex", 0, 4), "1a45dfa3", name);
    assert.equal(read(output + ".mp4").toString("ascii", 4, 8), "ftyp", name);
  }
});

test("exercise aliases point to the canonical artwork", () => {
  for (const [, alias, canonical] of catalog.matchAll(/^  "([^"]+)": "([^"]+)"/gm)) {
    assert.ok(media[alias.toLowerCase()], alias);
    assert.equal(media[alias.toLowerCase()], media[canonical.toLowerCase()], alias);
  }
});

test("corrected movement loops also have optimized formats", { skip: !localCorrections && "Local media is stored in R2" }, () => {
  const source = new URL("../media-source/exercise-corrections/", import.meta.url);
  for (const name of readdirSync(source).filter(file => file.endsWith(".gif"))) {
    const base = `../public/exercise-corrections/${name.slice(0, -4)}`;
    assert.equal(read(base + ".thumb.webp").toString("ascii", 8, 12), "WEBP", name);
    assert.equal(read(base + ".webm").toString("hex", 0, 4), "1a45dfa3", name);
    assert.equal(read(base + ".mp4").toString("ascii", 4, 8), "ftyp", name);
  }
});
