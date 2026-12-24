import { readFileSync, writeFileSync, renameSync } from "node:fs";
import pg from "pg";
import { digest, localUrl, snapshot } from "./catalog.mjs";
import { validateRelease } from "./release.mjs";
import { reviewedExercises } from "../dist/constants/reviewed-exercises.js";
import { normalizeExerciseName } from "../dist/constants/exercise-catalog.js";

const input = JSON.parse(readFileSync(process.argv[2], "utf8"));
const file = new URL("../src/constants/reviewed-data.ts",import.meta.url);
const original = readFileSync(file,"utf8");
const start = original.indexOf(" = [");
if (start<0 || JSON.stringify(JSON.parse(original.slice(start+3).trim().slice(0,-1))) !== JSON.stringify(reviewedExercises))
  throw Error("Build the server before promoting another exercise");
const db = new pg.Client({connectionString:localUrl(process.env.DATABASE_URL,process.env.NODE_ENV)});
await db.connect();
try {
  const staged = (await db.query("SELECT * FROM exercise_staging.free_db WHERE id=$1 AND snapshot=$2",
    [input.sourceId,snapshot])).rows[0];
  const media = JSON.parse(readFileSync(new URL("../../client/src/lib/exercise-gifs.json",import.meta.url)));
  const entry = validateRelease(input,staged,media,name=>readFileSync(new URL("../../client/public/exercises/"+name,import.meta.url)));
  const shared = (await db.query("SELECT name FROM public.exercises WHERE user_id IS NULL")).rows;
  if (shared.some(row=>normalizeExerciseName(row.name)===normalizeExerciseName(entry.exercise.name)) ||
      reviewedExercises.some(row=>row.sourceId===entry.sourceId))
    throw Error("Already published or conflicting name");
  const temporary = new URL(file.href+".tmp");
  writeFileSync(temporary,original.slice(0,start+3)+JSON.stringify([...reviewedExercises,entry],null,2)+";\n",{flag:"wx"});
  if (digest(readFileSync(file)) !== digest(original)) throw Error("Review list changed");
  renameSync(temporary,file);
  console.log("Review added. Build and test the release. Normal catalog sync publishes it.");
} finally { await db.end(); }
