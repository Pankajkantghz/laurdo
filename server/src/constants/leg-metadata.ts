import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  squat: ["Letting knees collapse inward", "Losing balance over the feet", "Use a stable stance and a depth you can control."],
  squatHold: ["Holding the breath", "Sliding your feet", "Use a non-slip surface and stand up before control fades."],
  jump: ["Landing stiff-legged", "Rushing into the next jump", "Use a clear level surface and reset between jumps."],
  lunge: ["Losing front-foot contact", "Letting the knee fall inward", "Start with a short comfortable range and use support for balance."],
  step: ["Springing off the trailing foot", "Dropping off the box", "Use a fixed platform low enough to step down slowly."],
  press: ["Lifting the pelvis off the pad", "Snapping the knees straight", "Check the stops and keep your feet clear of moving parts."],
  extension: ["Swinging the weight", "Lifting the hips off the seat", "Align the knees with the pivot and use a comfortable range."],
  curl: ["Jerking the heels", "Arching the lower back", "Control the return and use assistance if needed."],
  hinge: ["Rounding the back", "Leaning backward at the finish", "Keep the load close and stop before losing trunk control."],
  bridge: ["Arching the lower back", "Rotating the pelvis", "Keep the support stable and finish with hips in line with the torso."],
  kickback: ["Arching the lower back", "Turning the pelvis", "Use light resistance and keep a secure handhold."],
  abduction: ["Tilting the pelvis", "Rushing the return", "Keep your trunk steady and work within a comfortable range."],
  adduction: ["Swinging the leg", "Forcing a groin stretch", "Start with light resistance and avoid forcing the legs apart."],
  hipRotation: ["Rolling the hips back", "Separating the feet", "Keep the pelvis stacked and choose a light band."],
  hipFlexion: ["Leaning back", "Swinging the knee", "Use a stable handhold and keep the standing knee soft."],
  calf: ["Bouncing at the bottom", "Rolling the ankles outward", "Use a stable surface and keep the balls of the feet supported."],
  dorsiflexion: ["Lifting the heels", "Rocking the torso", "Keep your back supported against the wall."],
} as const;

type Pattern = keyof typeof cues;
const patterns: Record<string, Pattern> = {
  "Barbell Back Squat": "squat",
  "Barbell Front Squat": "squat",
  "Box Squat": "squat",
  "Goblet Squat": "squat",
  "Dumbbell Squat": "squat",
  "Hack Squat": "squat",
  "Smith Machine Squat": "squat",
  "Bulgarian Split Squat": "lunge",
  "Walking Lunges": "lunge",
  "Reverse Lunges": "lunge",
  "Forward Lunges": "lunge",
  "Jump Squats": "jump",
  "Pistol Squats": "squat",
  "Hindu Squats (Baithak)": "squat",
  "Bodyweight Squats": "squat",
  "Leg Press": "press",
  "Leg Extension": "extension",
  "Seated Leg Curl": "curl",
  "Lying Leg Curl": "curl",
  "Standing Leg Curl": "curl",
  "Romanian Deadlift": "hinge",
  "Hip Thrust": "bridge",
  "Glute Bridge": "bridge",
  "Hip Abduction Machine": "abduction",
  "Hip Adduction Machine": "adduction",
  "Standing Calf Raise": "calf",
  "Seated Calf Raise": "calf",
  "Leg Press Calf Raise": "calf",
  "Single-Leg Calf Raise": "calf",
  "Tibialis Raise": "dorsiflexion",
  "Landmine Squat": "squat",
  "Zercher Squat": "squat",
  "Dumbbell Sumo Squat": "squat",
  "Wall Sit": "squatHold",
  "Dumbbell Split Squat": "lunge",
  "Lateral Lunges": "lunge",
  "Cossack Squats": "lunge",
  "Dumbbell Step-ups": "step",
  "Single-Leg Press": "press",
  "Single-Leg Extension": "extension",
  "Single-Leg Seated Curl": "curl",
  "Single-Leg Lying Curl": "curl",
  "Dumbbell Romanian Deadlift": "hinge",
  "Single-Leg Romanian Deadlift": "hinge",
  "Barbell Good Morning": "hinge",
  "Kettlebell Deadlift": "hinge",
  "Nordic Hamstring Curl": "curl",
  "Stability Ball Leg Curl": "curl",
  "Sliding Leg Curl": "curl",
  "Cable Pull-Through": "hinge",
  "Dumbbell Hip Thrust": "bridge",
  "Single-Leg Hip Thrust": "bridge",
  "Single-Leg Glute Bridge": "bridge",
  "Cable Glute Kickback": "kickback",
  "Standing Cable Hip Abduction": "abduction",
  "Standing Cable Hip Adduction": "adduction",
  "Lateral Band Walk": "abduction",
  "Banded Clamshell": "hipRotation",
  "Standing Cable Hip Flexion": "hipFlexion",
  "Banded Hip Flexor March": "hipFlexion",
  "Smith Machine Calf Raise": "calf",
  "Dumbbell Seated Calf Raise": "calf",
};

const homeEquipment = new Set(["Dumbbell", "Dumbbells", "Kettlebell", "Bodyweight", "Wall",
  "Resistance band", "Exercise mat", "Sliders", "Stability ball", "Bench", "Stable platform", "Box"]);
const repEquipment = new Set(["Bodyweight", "Wall", "Resistance band", "Sliders", "Stability ball", "Nordic bench"]);
const calisthenics = new Set(["Bulgarian Split Squat", "Nordic Hamstring Curl", "Single-Leg Hip Thrust", "Wall Sit", "Tibialis Raise"]);
const unilateral = new Set(["Pistol Squats", "Standing Leg Curl", "Cable Glute Kickback",
  "Standing Cable Hip Abduction", "Standing Cable Hip Adduction", "Standing Cable Hip Flexion",
  "Banded Hip Flexor March", "Banded Clamshell", "Lateral Band Walk"]);
const compound = new Set<Pattern>(["squat", "squatHold", "jump", "lunge", "step", "press", "hinge", "bridge"]);

export function legMetadata(name: string) {
  const movementPattern = patterns[name];
  const [first, second, safety] = cues[movementPattern];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  if (equipment.includes("Bodyweight") || calisthenics.has(name)) environments.push("Calisthenics");
  if (equipment.every(item => homeEquipment.has(item))) environments.push("Home");
  const safetyInstructions: string[] = [safety];
  if (equipment.includes("Resistance band")) safetyInstructions.push("Check the loop for damage and secure it against slipping.");
  if (equipment.includes("Ankle cuff")) safetyInstructions.push("Check the cuff and keep the cable clear of the supporting foot.");
  if (equipment.includes("Rack") || equipment.includes("Smith machine")) safetyInstructions.push("Set the safety stops before loading.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  const oneSide = name.startsWith("Single-Leg") || unilateral.has(name) || movementPattern === "lunge" || movementPattern === "step";
  const reps = equipment.some(item => repEquipment.has(item)) || name === "Bulgarian Split Squat" || name === "Single-Leg Hip Thrust";
  return {
    slug, environments, movementPattern, safetyInstructions,
    commonMistakes: [first, second],
    laterality: oneSide ? "Unilateral" : "Bilateral",
    mechanics: compound.has(movementPattern) || name === "Lateral Band Walk" ? "Compound" : "Isolation",
    trackingType: movementPattern === "squatHold" ? "duration" : reps ? "repetitions" : "weight",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
