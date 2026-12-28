import type { WorkoutProgram, ProgramExercise, ProgramDay } from "./workout-programs";
const sources = [
 { title: "World Athletics — 100 m", url: "https://worldathletics.org/disciplines/sprints/100-metres" },
 { title: "World Athletics — 400 m", url: "https://worldathletics.org/disciplines/sprint-event/400-metres" },
 { title: "NSCA — Designing speed training sessions", url: "https://www.nsca.com/education/articles/kinetic-select/designing-speed-training-sessions/" },
 { title: "Sprint performance: scientific and coaching review", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6872694/" },
];
const work = (name: string, sets: string, distance: string, rest: number, note: string): ProgramExercise => ({ name, sets, reps: distance, rest, note, unit: "m" });
const day = (day: number, title: string, exercises: ProgramExercise[], note?: string): ProgramDay => ({ day, title, exercises, note });
const warmup = "Before fast work: 10–15 minutes of easy movement, dynamic mobility, drills, and 2–3 progressively faster build-ups. Finish with an easy walk and gentle mobility.";
const commonRules = [warmup,"Separate high-intensity sprint days with at least 48 hours of recovery. Easy drills are not another maximal sprint session.","Use full recovery between fast reps; extend rest or stop if times slow, mechanics tighten, or pain appears.","Begin at the lower volume. Build over 3–4 weeks, then use a lighter week. These are adaptable templates, not individualized coaching prescriptions.","After your first 3 sessions, review recovery, movement quality, and repeatability. This is a check-in, not an all-out time trial."];
const levels = ["Easy", "Medium", "Advanced"] as const;
export const sprintPrograms: WorkoutProgram[] = levels.flatMap((level, index) => {
 const easy = index === 0;
 const advanced = index === 2;
 const light = day(2,"Mechanics & easy recovery",[work("Relaxed strides",easy ? "4" : "4–6", "80–100",90,"Comfortable, relaxed pace around 65–75%; walk back. Add A-skips, high knees, and easy mobility.")],"Optional easy day. Skip if sore or fatigued; do not turn strides into sprints.");
 const speedDays = [
  day(1,"Acceleration & starts",[work("Standing starts",easy ? "4–6" : advanced ? "6–8" : "6",easy ? "20" : "20–30",advanced ? 180 : 150,easy ? "Smooth acceleration at 80–90%; standing or falling starts, no forced maximal effort." : "Fast, technically controlled acceleration; full walk/stand recovery."),work("Progressive build-ups",easy ? "2" : "3–4","40",180,"Build speed gradually and decelerate beyond the finish.")]),
  day(4,"Upright speed & rhythm",[work(easy ? "Progressive fast strides" : "Flying sprint",easy ? "4" : advanced ? "4–6" : "4",easy ? "60" : "20–30",easy ? 180 : 300,easy ? "Build gradually; 80–90% relaxed effort, not maximum velocity." : "20–30 m build-up before the timed fly zone. Approach 95–100% only when technically prepared; 3–5 min recovery."),...(!easy ? [work("Relaxed straightaway","3","40",180,"Smooth rhythm, not straining.")] : [])]),
  day(6,"Speed endurance",[work("Controlled repeats",easy ? "3" : advanced ? "4–6" : "4",easy ? "80–100" : "100–150",advanced ? 360 : 300,easy ? "80–85% effort; maintain relaxed form." : "About 90–95% controlled effort. Extend recovery when needed; no grinding final reps.")]),
 ];
 const hundred: WorkoutProgram = { id:`100m-${level.toLowerCase()}`,title:`100 m · ${level}`,level,goal:"100 m sprint",activityType:"RUN",description:easy ? "Build acceleration, rhythm, and basic sprint tolerance." : "Develop starts, upright speed, and sprint endurance.",schedule:"Starts · Optional easy drills · Rest · Upright speed · Rest · Speed endurance · Rest",rules:commonRules,sources,days:easy ? speedDays : [speedDays[0],light,...speedDays.slice(1)] };
 const fourHundred: WorkoutProgram = { id:`400m-${level.toLowerCase()}`,title:`400 m · ${level}`,level,goal:"400 m sprint",activityType:"RUN",description:easy ? "Introduce controlled speed and longer repeats with generous recovery." : "Balance acceleration, rhythm, and longer sprint endurance.",schedule:"Acceleration · Optional easy drills · Rest · Speed endurance · Rest · Tempo / special endurance · Rest",rules:[...commonRules,"Do not stack this plan on top of the 100 m plan. Choose one main sprint program.","Longer repetitions are controlled training efforts, not repeated all-out 400 m races."],sources,days:[
  day(1,"Acceleration & speed",[work("Standing starts",easy ? "4" : "6",easy ? "20" : "30",180,easy ? "80–90% relaxed acceleration." : "High-quality acceleration; stop before fatigue changes mechanics."),work("Fast relaxed runs",easy ? "3" : "4",easy ? "60" : "80",240,easy ? "Around 80–85%; smooth posture." : "Around 90–95%; recover fully.")]),
  ...(!easy ? [light] : []),
  day(4,"Speed endurance",[work("Controlled long repeats",easy ? "3" : advanced ? "3–4" : "3",easy ? "120–150" : "150–200",advanced ? 480 : 360,easy ? "Around 80–85%; 4–6 minutes recovery." : "Around 90%; 6–8 minutes recovery. Maintain mechanics through the finish.")]),
  day(6,advanced ? "Special endurance" : "Tempo & pacing",[work(advanced ? "Long sprint repetitions" : "Rhythm repetitions",advanced ? "2" : easy ? "4" : "5–6",advanced ? "250–300" : easy ? "100" : "100–150",advanced ? 900 : 120,advanced ? "Around 90–95%; 10–15 minutes recovery. Experienced sprinters with an established base only." : "Comfortable 65–75% rhythm; 90–120 seconds recovery. This is the lighter day.")]),
 ] };
 return [hundred,fourHundred];
});

// One entry for the user's repeated four-day speed outline.
sprintPrograms.push({
 id: "weekly-speed-routine",
 title: "Weekly Speed Routine",
 level: "Advanced",
 goal: "General speed",
 activityType: "RUN",
 description: "Four track days covering starts, mechanics, flying sprints, and speed endurance.",
 schedule: "Acceleration · Mechanics & light flush · Rest / mobility · Top speed · Speed endurance · Recovery · Recovery",
 rules: [
  "Acceleration (0–30/40 m): practice first-step drive, forward lean, and horizontal force from standing, falling, or crouch starts.",
  "Maximal velocity: use a 20–30 m build-up before a 20–40 m fly zone. Practice upright posture, relaxed turnover, and quick ground contact.",
  "Drills and strides: reinforce posture, arm drive, and elastic contacts without accumulating grinding fatigue.",
  "Speed endurance: 80–200 m repeats develop the ability to sustain fast mechanics; allow generous recovery.",
  "Warm up before every fast session: easy jogging, dynamic mobility, sprint drills, and 2–3 submaximal build-ups. Cool down afterwards.",
  "Take full recovery between fast reps. If times slow or form tightens, extend rest or stop the set.",
  "Build volume gradually across 3–4 weeks. Avoid heavy eccentric leg work or maximal sprints on consecutive days. Move Day 5 later or make it recovery if Day 4 leaves you fatigued.",
  "Days 6–7: light cross-training, mobility, or complete rest.",
 ],
 days: [
  day(1,"Acceleration & starts",[
   work("Acceleration starts","6–8","20–30",150,"Falling, 2-point, or standing starts. Full walk/stand recovery: 1.5–2.5 minutes between reps."),
   work("Progressive build-ups","3–4","40",150,"Build speed progressively; keep mechanics relaxed."),
  ],"Dynamic warm-up before the fast repetitions."),
  day(2,"Mechanics & light flush",[
   { name:"Easy jog",sets:"1",reps:"600–900",rest:0,unit:"sec",note:"10–15 minutes, easy pace." },
   work("Sprint drills","1","20",60,"A-skips, B-skips, and high knees. Distance is a practice guide; keep the drill work light."),
   work("Strides / build-ups","4–6","80–100",90,"About 85–90% effort; walk back, allowing 60–90 seconds recovery."),
  ],"Mechanics-focused session. Reduce intensity if the previous session has not fully cleared."),
  day(4,"Top speed — Flying sprints",[
   work("Flying sprint","4–6","20–30",300,"Add a 20–30 m build-up before the fly zone. 95–100% only with readiness and sound technique; rest 3–5 minutes."),
   work("Relaxed straightaway","3","40",180,"Fast and relaxed; avoid straining."),
  ],"Day 3 is rest, light mobility, or easy walking. Warm up dynamically before top-speed work."),
  day(5,"Speed endurance",[
   work("Speed-endurance repeat","4–6","100–150",360,"About 90–95% controlled speed. Recover 3–6 minutes with walking or easy jogging. Alternative: 3 × 200 m split/build, not additional volume."),
  ],"Warm up and cool down. Move this session later if needed to avoid consecutive maximal-effort days."),
 ],
});
