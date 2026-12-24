import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {checkCoverage,fullBodyFamilies,reviewGroups,digest,localUrl,plan,snapshot} from "./catalog.mjs";
import {validateRelease} from "./release.mjs";
import {GLOBAL_EXERCISES} from "../dist/constants/exercise-catalog.js";

const file=readFileSync(new URL("./free-exercise-db/exercises.json",import.meta.url));
const input=JSON.parse(file);
const existing=GLOBAL_EXERCISES.map(x=>({id:x.name,name:x.name,user_id:null}));
const rows=plan(input,existing);
const byName=name=>rows.find(x=>x.name===name);
test("pinned import retains every source ID and omits external artwork",()=>{
  assert.equal(digest(file),snapshot);
  assert.equal(rows.length,897);
  assert.equal(new Set(rows.map(x=>x.id)).size,897);
  assert.ok(rows.every(x=>!("images" in x.record)));
  assert.deepEqual(plan(input,existing),rows);
});
test("exact, aliases and source-specific variants map to shared IDs only",()=>{
  assert.equal(byName("Barbell Bench Press - Medium Grip").exercise_id,"Barbell Bench Press");
  assert.equal(byName("Smith Machine Decline Press").exercise_id,"Decline Smith Machine Bench Press");
  assert.equal(byName("One-Legged Cable Kickback").exercise_id,"Cable Glute Kickback");
  assert.equal(byName("Dumbbell Shoulder Press").exercise_id,"Seated Dumbbell Shoulder Press");
  assert.equal(byName("Cable Chest Press").state,"conflict");
  const record=byName("3/4 Sit-Up").record;
  assert.equal(plan([record],[{name:record.name,id:"private",user_id:"user"}])[0].exercise_id,null);
});
test("duplicate content and missing instructions cannot become candidates",()=>{
  assert.equal(byName("Seated Leg Tucks").duplicate_of,byName("Seated Flat Bench Leg Pull-In").id);
  assert.equal(byName("Iron Cross").state,"incomplete");
  assert.equal(byName("Side Jackknife").state,"incomplete");
  assert.throws(()=>plan([input[0],input[0]],existing),/repeated/);
  assert.throws(()=>plan(input,[existing[0],existing[0]]),/Conflicting/);
});
test("staging refuses remote URLs, production and connection overrides",()=>{
  const url="postgresql://127.0.0.1:5544/laurdo_catalog_local";
  for(const v of [url+"?host=remote",url.replace("127.0.0.1","remote"),url+"2"])
    assert.throws(()=>localUrl(v));
  assert.throws(()=>localUrl(url,"production"));
});
test("only explicit content and media approvals for new, pending names pass",()=>{
  const r={sourceId:"fixture",reviewedBy:"test",reviewedOn:"2026-01-01",contentApproved:true,animationApproved:true,
    exercise:{name:"Fixture",category:"ABS",description:"Test"},
    guide:{primaryMuscles:["Core"],secondaryMuscles:["Glutes"],instructions:["a","b","c"],equipment:["Bodyweight"],difficulty:"Beginner"},
    metadata:{slug:"fixture",environments:["Gym"],trackingType:"repetitions",laterality:"Bilateral",mechanics:"Compound",
      movementPattern:"test",safetyInstructions:["test"],commonMistakes:["test"]}};
  const run=(entry,state="pending",read=()=>Buffer.from("xPNG NETSCAPE2.0 ANIM"))=>
    validateRelease(entry,{id:"fixture",name:"Fixture",state},{fixture:"fixture"},read);
  assert.deepEqual(run(r),r);
  assert.throws(()=>run({...r,sourceId:"Barbell_Guillotine_Bench_Press"}),/blocks publication/);
  for(const state of ["duplicate","conflict","incomplete","mapped"]) assert.throws(()=>run(r,state));
  for(const field of ["contentApproved","animationApproved"]) assert.throws(()=>run({...r,[field]:false}));
  assert.throws(()=>run({...r,exercise:{...r.exercise,name:"Bench Press"}}),/alias/);
  assert.throws(()=>run(r,"pending",()=>Buffer.from("")),/animation/);
});

test("approved release inserts once and cannot overwrite another ID or custom history",async()=>{
  const {syncExerciseCatalog}=await import("../dist/features/exercises/exercise-catalog.service.js");
  const {reviewedByName}=await import("../dist/constants/reviewed-exercises.js");
  const item={name:"Publication fixture",description:"Test",category:"ABS"};
  const rows=GLOBAL_EXERCISES.map((e,i)=>({...e,id:String(i),userId:null,movementFocus:e.movementFocus??null}));
  rows.push({id:"custom",userId:"owner",name:item.name,category:"OTHER"});
  const before=structuredClone(rows);
  const tx={$executeRaw:async()=>1,exercise:{
    findMany:async()=>[...rows],
    create:async({data})=>rows.push({...data,id:"new"}),
    update:async()=>assert.fail("No update allowed"),
  }};
  const db={$transaction:fn=>fn(tx)};
  GLOBAL_EXERCISES.push(item);
  reviewedByName.set(item.name,{exercise:item});
  try {
    assert.equal((await syncExerciseCatalog(db)).inserted,1);
    assert.equal((await syncExerciseCatalog(db)).inserted,0);
    assert.deepEqual(rows.slice(0,-1),before);
    rows.at(-1).description="Existing content";
    await assert.rejects(syncExerciseCatalog(db),/overwrite/);
  } finally {
    reviewedByName.delete(item.name);
    GLOBAL_EXERCISES.pop();
  }
});

test("chest review covers each candidate without merging distinct equipment or grips", async()=>{
  const {reviews}=await import("./catalog.mjs");
  const chest=rows.filter(x=>x.record.primaryMuscles.includes("chest"));
  for(const r of chest){
    const decision=reviews.get(r.id);
    if(!decision){
      assert.ok(["mapped","duplicate"].includes(r.state),r.name);
      continue;
    }
    assert.ok(decision.note.trim(),r.name);
    if(decision.route==="map") assert.equal(r.target,decision.title);
    if(decision.route==="hold") assert.equal(r.state,"conflict");
    if(decision.route==="duplicate"){
      assert.equal(r.duplicate_of,decision.duplicateOf);
      assert.equal(rows.find(x=>x.id===r.duplicate_of).name,decision.title);
    }
  }
  assert.equal(byName("Leverage Decline Chest Press").exercise_id,"Decline Machine Chest Press");
  assert.equal(byName("Cross Over - With Bands").exercise_id,"Resistance Band Chest Fly");
  assert.equal(byName("Bench Press - With Bands").exercise_id,null);
  assert.equal(byName("Cable Chest Press").state,"conflict");
  assert.equal(byName("Neck Press").duplicate_of,byName("Barbell Guillotine Bench Press").id);
});

test("shoulder review covers all primary shoulder records and retains distinct variations",async()=>{
  const {reviews}=await import("./catalog.mjs");
  const shoulder=rows.filter(x=>x.record.primaryMuscles.includes("shoulders"));
  assert.equal(shoulder.length,130);
  for(const row of shoulder){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.equal(row.state,"mapped",row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="map") {
      assert.equal(row.state,"mapped",row.name);
      assert.equal(row.target,decision.title);
    } else if(decision.route==="hold") {
      assert.ok(["conflict","incomplete"].includes(row.state),row.name);
    } else if(decision.route==="duplicate") {
      assert.equal(row.state,"duplicate");
      const target=shoulder.find(x=>x.id===row.duplicate_of);
      assert.equal(target?.name,decision.title);
      assert.equal(target.state,"pending");
    } else {
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  assert.equal(byName("Battling Ropes").exercise_id,"Battle Ropes");
  assert.equal(byName("Barbell Shoulder Press").exercise_id,"Seated Barbell Shoulder Press");
  assert.equal(byName("External Rotation").exercise_id,"Side-Lying Dumbbell External Rotation");
  assert.equal(byName("Kettlebell Seesaw Press").duplicate_of,byName("Alternating Kettlebell Press").id);
  assert.equal(byName("Low Pulley Row To Neck").duplicate_of,byName("Cable Rope Rear-Delt Rows").id);
  assert.equal(byName("Single-Arm Linear Jammer").state,"conflict");
  assert.equal(byName("Iron Cross").state,"incomplete");
  const title=name=>reviews.get(byName(name).id).title;
  assert.notEqual(title("Double Kettlebell Jerk"),title("Two-Arm Kettlebell Jerk"));
  assert.notEqual(title("Cable Shoulder Press"),title("Seated Cable Shoulder Press"));
});

test("back review includes all four source groups and links only equivalent movements",async()=>{
  const {reviews,reviewGroups}=await import("./catalog.mjs");
  assert.deepEqual(new Set(reviewGroups.back),new Set(["lats","middle back","lower back","traps"]));
  const back=rows.filter(x=>x.record.primaryMuscles.some(m=>reviewGroups.back.includes(m)));
  assert.equal(back.length,117);
  for(const row of back){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.equal(row.state,"mapped",row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="map"){
      assert.equal(row.exercise_id,decision.title,row.name);
    } else if(decision.route==="hold"){
      assert.equal(row.state,"conflict",row.name);
    } else if(decision.route==="duplicate"){
      assert.equal(row.state,"duplicate");
      const original=back.find(x=>x.id===row.duplicate_of);
      assert.equal(original?.name,decision.title);
      assert.ok(["pending","mapped"].includes(original.state));
    } else {
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  assert.equal(byName("Middle Back Shrug").exercise_id,"Incline Dumbbell Shrugs");
  assert.equal(byName("Incline Bench Pull").exercise_id,"Incline Bench Rear Delt Row");
  assert.equal(byName("V-Bar Pullup").exercise_id,"Neutral-Grip Pull-ups");
  assert.equal(byName("Suspended Row").duplicate_of,byName("Inverted Row with Straps").id);
  assert.equal(byName("One-Arm Long Bar Row").duplicate_of,byName("Bent Over One-Arm Long Bar Row").id);
  const title=name=>reviews.get(byName(name).id).title;
  assert.notEqual(title("Deadlift with Bands"),title("Reverse Band Deadlift"));
  assert.match(title("One Arm Chin-Up"),/Towel-Assisted/);
  assert.match(title("One Handed Hang"),/Foot-Assisted/);
});

test("legs and glutes cover six muscle groups and keep every review decision traceable",async()=>{
  const {reviews,reviewGroups}=await import("./catalog.mjs");
  const muscles=reviewGroups["legs-glutes"];
  assert.deepEqual(new Set(muscles),new Set(["quadriceps","hamstrings","glutes","calves","adductors","abductors"]));
  const group=rows.filter(x=>x.record.primaryMuscles.some(m=>muscles.includes(m)));
  assert.equal(group.length,314);
  const members=new Map(group.map(x=>[x.id,x]));
  for(const row of group){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.equal(row.state,"mapped",row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="map"){
      assert.equal(row.exercise_id,decision.title,row.name);
    }else if(decision.route==="hold"){
      assert.equal(row.state,"conflict",row.name);
      assert.equal(row.exercise_id,null);
    }else if(decision.route==="duplicate"){
      assert.equal(row.state,"duplicate",row.name);
      const original=members.get(row.duplicate_of);
      assert.equal(original?.name,decision.title,row.name);
      assert.ok(["pending","mapped"].includes(original.state),row.name);
    }else{
      assert.ok(["strength","conditioning","power","mobility"].includes(decision.route),row.name);
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  assert.equal(byName("Thigh Adductor").exercise_id,"Hip Adduction Machine");
  assert.equal(byName("Thigh Abductor").exercise_id,"Hip Abduction Machine");
  assert.equal(byName("Butt Lift (Bridge)").exercise_id,"Glute Bridge");
  assert.equal(byName("One-Legged Cable Kickback").exercise_id,"Cable Glute Kickback");
  assert.equal(byName("Alternating Split Squat Jumps").duplicate_of,byName("Scissors Jump").id);
  assert.equal(byName("Calf Raise On A Dumbbell").state,"conflict");
  const title=name=>reviews.get(byName(name).id).title;
  assert.notEqual(title("Squat with Bands"),title("Squats - With Bands"));
  assert.notEqual(title("Glute Kickback"),title("Rear Leg Raises"));
  assert.match(title("Bench Jump"),/Over/);
  assert.equal(byName("Front Box Jump").exercise_id,"Box Jumps");
});

test("biceps review checks arm support, grip, pulley height and equipment",async()=>{
  const {reviews,reviewGroups}=await import("./catalog.mjs");
  assert.deepEqual(reviewGroups.biceps,["biceps"]);
  const group=rows.filter(x=>x.record.primaryMuscles.includes("biceps"));
  assert.equal(group.length,53);
  for(const row of group){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.equal(row.state,"mapped",row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="map"){
      assert.equal(row.exercise_id,decision.title,row.name);
    }else if(decision.route==="hold"){
      assert.equal(row.state,"conflict",row.name);
      assert.equal(row.exercise_id,null);
    }else{
      assert.ok(["strength","mobility"].includes(decision.route),row.name);
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  assert.equal(byName("Machine Bicep Curl").exercise_id,byName("Machine Preacher Curls").exercise_id);
  assert.equal(byName("Overhead Cable Curl").exercise_id,byName("High Cable Curls").exercise_id);
  assert.equal(byName("Reverse Barbell Preacher Curls").state,"conflict");
  assert.equal(byName("Spider Curl").state,"conflict");
  const title=name=>reviews.get(byName(name).id).title;
  assert.notEqual(title("Close-Grip EZ-Bar Curl with Band"),title("Close-Grip EZ Bar Curl"));
  assert.notEqual(title("Zottman Curl"),title("Zottman Preacher Curl"));
  assert.notEqual(title("Two-Arm Dumbbell Preacher Curl"),byName("One Arm Dumbbell Preacher Curl").target);
});

test("triceps review preserves shared decisions, grip and support differences",async()=>{
  const {reviews,reviewGroups}=await import("./catalog.mjs");
  assert.deepEqual(reviewGroups.triceps,["triceps"]);
  const group=rows.filter(x=>x.record.primaryMuscles.includes("triceps"));
  assert.equal(group.length,73);
  for(const row of group){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.equal(row.state,"mapped",row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="map"){
      assert.equal(row.exercise_id,decision.title,row.name);
    }else if(decision.route==="hold"){
      assert.equal(row.state,"conflict",row.name);
      assert.equal(row.exercise_id,null);
    }else{
      assert.ok(["strength","mobility"].includes(decision.route),row.name);
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  const halo=byName("Kettlebell Halo with Overhead Extension");
  assert.ok(group.includes(halo) && halo.record.primaryMuscles.includes("shoulders"));
  assert.equal(reviews.get(halo.id).route,"strength");
  assert.equal(byName("Body Tricep Press").exercise_id,"Bodyweight Triceps Extension");
  assert.equal(byName("Parallel Bar Dip").exercise_id,"Parallel Bar Triceps Dips");
  assert.equal(byName("Triceps Overhead Extension with Rope").exercise_id,"Overhead Cable Triceps Extension");
  assert.equal(byName("Speed Band Overhead Triceps").exercise_id,"Resistance Band Overhead Triceps Extension");
  assert.equal(byName("One Arm Floor Press").state,"conflict");
  const title=name=>reviews.get(byName(name).id).title;
  assert.match(title("Cable One Arm Tricep Extension"),/Underhand/);
  assert.notEqual(title("One Arm Pronated Dumbbell Triceps Extension"),title("One Arm Supinated Dumbbell Triceps Extension"));
  assert.notEqual(title("Low Cable Triceps Extension"),byName("Cable Lying Triceps Extension").target);
});

test("forearm review distinguishes grip, laterality, equipment and mislabeled rotations",async()=>{
  const {reviews,reviewGroups}=await import("./catalog.mjs");
  assert.deepEqual(reviewGroups.forearms,["forearms"]);
  const group=rows.filter(x=>x.record.primaryMuscles.includes("forearms"));
  assert.equal(group.length,25);
  for(const row of group){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.equal(row.state,"mapped",row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="hold"){
      assert.equal(row.state,"conflict",row.name);
      assert.equal(row.exercise_id,null);
    }else if(decision.route==="duplicate"){
      const original=group.find(x=>x.id===row.duplicate_of);
      assert.equal(row.state,"duplicate");
      assert.equal(original?.name,decision.title);
      assert.ok(["pending","mapped"].includes(original.state));
    }else{
      assert.ok(["strength","mobility"].includes(decision.route),row.name);
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  for(const grip of ["Down","Up"]){
    const original=byName("Palms-"+grip+" Dumbbell Wrist Curl Over A Bench");
    assert.equal(byName("Seated Dumbbell Palms-"+grip+" Wrist Curl").duplicate_of,original.id);
    const single=byName("Seated One-Arm Dumbbell Palms-"+grip+" Wrist Curl");
    assert.equal(single.exercise_id,grip==="Down"?"Reverse Dumbbell Wrist Curl":"Dumbbell Wrist Curl");
    assert.notEqual(original.exercise_id,single.exercise_id);
  }
  for(const name of ["Dumbbell Lying Pronation","Dumbbell Lying Supination"])
    assert.equal(byName(name).state,"conflict");
  assert.notEqual(byName("Standing Olympic Plate Hand Squeeze").exercise_id,byName("Plate Pinch").exercise_id);
  assert.notEqual(byName("Wrist Rotations with Straight Bar").exercise_id,byName("Wrist Roller").exercise_id);
});

test("core review distinguishes support, equipment, and duplicate records across groups",async()=>{
  const {reviews,reviewGroups}=await import("./catalog.mjs");
  assert.deepEqual(reviewGroups["core-abs"],["abdominals"]);
  const group=rows.filter(x=>x.record.primaryMuscles.includes("abdominals"));
  assert.equal(group.length,93);
  for(const row of group){
    const decision=reviews.get(row.id);
    if(!decision){
      assert.ok(["mapped","duplicate","incomplete"].includes(row.state),row.name);
      continue;
    }
    assert.ok(decision.note.trim(),row.name);
    if(decision.route==="map"){
      assert.equal(row.exercise_id,decision.title,row.name);
    }else if(decision.route==="hold"){
      assert.equal(row.state,"conflict",row.name);
      assert.equal(row.exercise_id,null);
    }else if(decision.route==="duplicate"){
      assert.equal(row.state,"duplicate");
      const original=rows.find(x=>x.id===row.duplicate_of);
      assert.equal(original?.name,decision.title);
      assert.ok(["pending","mapped"].includes(original.state));
    }else{
      assert.ok(["strength","mobility","power"].includes(decision.route),row.name);
      assert.ok(decision.title.trim(),row.name);
      assert.ok(["pending","mapped"].includes(row.state),row.name);
    }
  }
  assert.equal(byName("Air Bike").exercise_id,"Bicycle Crunch");
  assert.notEqual(byName("Fan Bike").exercise_id,byName("Air Bike").exercise_id);
  assert.equal(byName("Leg Pull-In").duplicate_of,byName("Flat Bench Leg Pull-In").id);
  assert.equal(byName("Seated Leg Tucks").duplicate_of,byName("Seated Flat Bench Leg Pull-In").id);
  assert.equal(byName("Overhead Stretch").duplicate_of,byName("Upward Stretch").id);
  assert.equal(byName("Side Jackknife").state,"incomplete");
  assert.equal(byName("Lower Back Curl").state,"conflict");
  assert.equal(byName("Exercise Ball Pull-In").exercise_id,"Stability Ball Knee Tuck");
  const title=name=>reviews.get(byName(name).id).title;
  assert.match(title("Knee/Hip Raise On Parallel Bars"),/Straight-Leg/);
  assert.notEqual(title("Crunch - Legs On Exercise Ball"),title("Exercise Ball Crunch"));
});
test("all source groups are covered and candidate names are distinct", () => {
  checkCoverage(rows);
  const muscles = new Set(Object.values(reviewGroups).flat());
  for (const row of rows) assert.ok(row.record.primaryMuscles.some(m => muscles.has(m)), row.name);
  assert.throws(() => checkCoverage([...rows, {name:"Fan Bike",id:"another-bike"}]), /Conflicting proposed name/);
});
test("full-body families reuse the muscle review including every Olympic and strongman lift", () => {
  for (const row of input.filter(r => ["strongman","olympic weightlifting"].includes(r.category))) {
    assert.ok(fullBodyFamilies.has(row.id),row.id);
  }
  assert.equal(byName("Power Clean").state,"mapped");
  assert.equal(byName("Clean").state,"pending");
});
test("neck review separates isometric candidates from specialist holds", () => {
  const neck = rows.filter(r => r.record.primaryMuscles.includes("neck"));
  assert.equal(neck.length,8);
  assert.equal(neck.filter(r => r.state === "conflict").length,6);
  assert.equal(neck.filter(r => r.state === "pending" && r.name.includes("Isometric")).length,2);
});
