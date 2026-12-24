import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  overheadPress: ["Arching the lower back", "Pressing behind the head", "Keep the load over a stable base and use only a comfortable overhead range."],
  pushPress: ["Dipping forward", "Losing control of the descent", "Use a light load until leg drive and overhead control are coordinated."],
  diagonalPress: ["Twisting the trunk", "Leaning into the finish", "Secure the landmine pivot and leave room for the bar to travel."],
  lateralRaise: ["Swinging the trunk", "Shrugging the shoulders", "Use a light load and stop at a comfortable height."],
  frontRaise: ["Leaning back", "Using momentum", "Use a controllable load and keep the lift near shoulder height."],
  uprightRow: ["Pulling too high", "Bending the wrists", "Keep elbows below shoulder level and stop if the shoulder pinches."],
  reverseFly: ["Rowing instead of sweeping", "Lifting the chest for momentum", "Keep a small elbow bend and avoid forcing the arms behind the torso."],
  rearDeltRow: ["Lifting off the pad", "Pulling toward the hips", "Use a stable bench and keep the neck in line with the spine."],
  facePull: ["Leaning back", "Jutting the head forward", "Check the attachment before pulling and control the return."],
  scaption: ["Turning the thumbs down", "Shrugging", "Use light weights and stay within a comfortable arc."],
  rotation: ["Moving the elbow away from the side", "Rotating the torso", "Use very light resistance and never force the end of the rotation."],
  scapularControl: ["Arching the back", "Tensing the neck", "Use a small comfortable range and keep the movement controlled."],
  pikePress: ["Dropping the hips", "Flaring the elbows", "Keep weight off the head and neck. Reduce depth if control is lost."],
  carry: ["Leaning sideways", "Letting the elbow buckle", "Use a clear route and stop before overhead stability fades."],
} as const;

type Pattern = keyof typeof cues;
const patterns: Record<string, Pattern> = {
  "Barbell Military Press": "overheadPress",
  "Seated Barbell Shoulder Press": "overheadPress",
  "Dumbbell Military Press": "overheadPress",
  "Seated Dumbbell Shoulder Press": "overheadPress",
  "Arnold Press": "overheadPress",
  "Machine Shoulder Press": "overheadPress",
  "Push Press": "pushPress",
  "Landmine Press": "diagonalPress",
  "Single-Arm Landmine Press": "diagonalPress",
  "Landmine Push Press": "diagonalPress",
  "Dumbbell Lateral Raise": "lateralRaise",
  "Cable Lateral Raise": "lateralRaise",
  "Machine Lateral Raise": "lateralRaise",
  "Barbell Upright Row": "uprightRow",
  "Dumbbell Upright Row": "uprightRow",
  "Cable Upright Row": "uprightRow",
  "Dumbbell Rear Delt Fly": "reverseFly",
  "Incline Bench Rear Delt Row": "rearDeltRow",
  "Cable Rear Delt Fly": "reverseFly",
  "Reverse Pec Deck": "reverseFly",
  "Face Pull": "facePull",
  "Smith Machine Shoulder Press": "overheadPress",
  "Single-Arm Dumbbell Shoulder Press": "overheadPress",
  "Single-Arm Kettlebell Press": "overheadPress",
  "Resistance Band Shoulder Press": "overheadPress",
  "Dumbbell Front Raise": "frontRaise",
  "Barbell Front Raise": "frontRaise",
  "Plate Front Raise": "frontRaise",
  "Single-Arm Cable Front Raise": "frontRaise",
  "Seated Dumbbell Lateral Raise": "lateralRaise",
  "Resistance Band Lateral Raise": "lateralRaise",
  "Dumbbell Scaption": "scaption",
  "EZ-Bar Upright Row": "uprightRow",
  "Incline Dumbbell Rear Delt Fly": "reverseFly",
  "Resistance Band Pull-Apart": "reverseFly",
  "Resistance Band Face Pull": "facePull",
  "Incline Dumbbell Y Raise": "scapularControl",
  "Side-Lying Dumbbell External Rotation": "rotation",
  "Cable External Rotation": "rotation",
  "Cable Internal Rotation": "rotation",
  "Resistance Band External Rotation": "rotation",
  "Scapular Push-ups": "scapularControl",
  "Forearm Wall Slide": "scapularControl",
  "Pike Push-ups": "pikePress",
  "Single-Arm Overhead Dumbbell Carry": "carry",
};

const gymOnly = new Set(["Rack", "Landmine", "Smith machine", "Barbell", "EZ bar", "Cable machine",
  "Shoulder press machine", "Lateral raise machine", "Pec deck"]);
const unilateral = new Set(["Cable Lateral Raise", "Side-Lying Dumbbell External Rotation",
  "Cable External Rotation", "Cable Internal Rotation"]);
const isolation = new Set<Pattern>(["lateralRaise", "frontRaise", "reverseFly", "scaption", "rotation"]);

export function shoulderMetadata(name: string) {
  const movementPattern = patterns[name];
  const [first, second, safety] = cues[movementPattern];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  if (equipment.includes("Bodyweight") || equipment.includes("Wall")) environments.push("Calisthenics");
  if (!equipment.some(item => gymOnly.has(item))) environments.push("Home");
  const safetyInstructions: string[] = [safety];
  if (equipment.includes("Resistance band")) safetyInstructions.push("Inspect the band and check its anchor before applying tension.");
  if (equipment.includes("Smith machine")) safetyInstructions.push("Test the safety stops before adding plates.");
  const unloaded = equipment.some(item => ["Resistance band", "Bodyweight", "Wall"].includes(item));
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    slug, environments, movementPattern, safetyInstructions,
    commonMistakes: [first, second],
    laterality: name.startsWith("Single-Arm") || unilateral.has(name) ? "Unilateral" : "Bilateral",
    mechanics: isolation.has(movementPattern) ? "Isolation" : "Compound",
    trackingType: movementPattern === "carry" ? "distance" : unloaded ? "repetitions" : "weight",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
