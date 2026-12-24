import { isDeepStrictEqual } from "node:util";
import { readFileSync, writeFileSync } from "node:fs";
import pg from "pg";
import { checkCoverage, fullBodyFamilies, digest, localUrl, plan, reviewGroups, reviews, snapshot } from "./catalog.mjs";

const file = readFileSync(process.argv[2] ?? "staging/free-exercise-db/exercises.json");
if (digest(file) !== snapshot) throw Error("Unrecognized source revision. Review mappings before changing the snapshot.");
const input = JSON.parse(file);
const db = new pg.Client({connectionString: localUrl(process.env.DATABASE_URL, process.env.NODE_ENV)});
await db.connect();
const history = async () => (await db.query(`
  SELECT (SELECT count(*) FROM public.exercises) AS exercises,
         (SELECT count(*) FROM public.workout_exercises) AS links,
         (SELECT count(*) FROM public.workouts) AS workouts,
         (SELECT md5(string_agg(to_jsonb(e)::text, ',' ORDER BY id)) FROM public.exercises e) AS catalog,
         (SELECT md5(string_agg(to_jsonb(w)::text, ',' ORDER BY id)) FROM public.workouts w) AS sessions,
         (SELECT md5(string_agg(to_jsonb(s)::text, ',' ORDER BY id)) FROM public.workout_exercises s) AS sets
`)).rows[0];

try {
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(73182026)");
  const before = await history();
  const existing = (await db.query("SELECT id,name,user_id FROM public.exercises WHERE user_id IS NULL")).rows;
  const rows = plan(input,existing);
  checkCoverage(rows);
  await db.query(`
    CREATE SCHEMA IF NOT EXISTS exercise_staging;
    CREATE TABLE IF NOT EXISTS exercise_staging.free_db (
      id text PRIMARY KEY, name text NOT NULL, record jsonb NOT NULL,
      snapshot text NOT NULL, state text NOT NULL CHECK (state IN ('mapped','pending','incomplete','duplicate','conflict')),
      exercise_id text,
      duplicate_of text REFERENCES exercise_staging.free_db(id) DEFERRABLE INITIALLY DEFERRED,
      target text,
      CHECK ((state='mapped')=(exercise_id IS NOT NULL)),
      CHECK ((state='duplicate')=(duplicate_of IS NOT NULL))
    );
  `);
  const result = await db.query(`
    INSERT INTO exercise_staging.free_db AS s (id,name,record,snapshot,state,exercise_id,duplicate_of,target)
    SELECT id,name,record,$2,state,exercise_id,duplicate_of,target FROM jsonb_to_recordset($1::jsonb)
      AS x(id text,name text,record jsonb,state text,exercise_id text,duplicate_of text,target text)
    ON CONFLICT (id) DO UPDATE SET state=excluded.state, exercise_id=excluded.exercise_id,
      duplicate_of=excluded.duplicate_of,target=excluded.target
    WHERE s.snapshot=excluded.snapshot AND s.exercise_id IS NULL AND
      (s.state,s.exercise_id,s.duplicate_of,s.target) IS DISTINCT FROM
      (excluded.state,excluded.exercise_id,excluded.duplicate_of,excluded.target)
  `,[JSON.stringify(rows),snapshot]);
  const saved = (await db.query("SELECT * FROM exercise_staging.free_db")).rows;
  const expected = new Map(rows.map(r=>[r.id,r]));
  if(saved.length!==rows.length) throw Error("Unexpected staged row count");
  for (const r of saved) {
    const item = expected.get(r.id);
    if(!item || !isDeepStrictEqual(r.record,item.record) || r.name!==item.name || r.target!==item.target || r.duplicate_of!==item.duplicate_of || r.snapshot!==snapshot || r.exercise_id!==item.exercise_id || r.state!==item.state)
      throw Error("Existing mapping or source changed. Review " + r.id);
  }
  const after = await history();
  if(JSON.stringify(before)!==JSON.stringify(after)) throw Error("Catalog or history changed");
  await db.query("COMMIT");
  const counts = Object.entries(Object.groupBy(rows,r=>r.state)).map(([s,list])=>[s,list.length]);
  console.log({total:rows.length, changed:result.rowCount, ...Object.fromEntries(counts),
    distinctMappedIds:new Set(rows.map(r=>r.exercise_id).filter(Boolean)).size,
    preserved:{exercises:before.exercises,workouts:before.workouts,sets:before.links}});
  const report = rows.map(({id,name,state,target,duplicate_of,record}) =>
    [state,id,name,target,duplicate_of,record.equipment,record.primaryMuscles.join(", "),record.level,
      reviews.get(id)?.route,reviews.get(id)?.title,reviews.get(id)?.note]);
  const csv = [["Status","Source ID","Source name","Laurdo name or suggestion","Duplicate of","Equipment","Primary muscles","Level","Review route","Proposed name","Review notes"],...report];
  const writeCsv = (fileName,lines) => writeFileSync(new URL("./free-exercise-db/"+fileName,import.meta.url),
    lines.map(row=>row.map(v=>'"'+String(v??"").replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(",")).join("\n")+"\n");
  writeCsv("review.csv",csv);
  writeCsv("candidates.csv", [csv[0], ...report.filter(line => line[0] === "pending")]);
  writeCsv("full-body-review.csv", [[...csv[0], "Movement family"], ...report.flatMap(line => {
    const family = fullBodyFamilies.get(line[1]);
    return family ? [[...line, family]] : [];
  })]);
  for (const [group, muscles] of Object.entries(reviewGroups)) {
    writeCsv(group + "-review.csv",[csv[0],...report.filter((_,i)=>rows[i].record.primaryMuscles.some(m => muscles.includes(m)))]);
  }
} catch(error) {
  await db.query("ROLLBACK");
  throw error;
} finally {await db.end()}
