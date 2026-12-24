import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  hinge: ["Rounding the lower back", "Leaning backward at the top", "Brace before each pull and reset on a stable surface."],
  explosivePull: ["Pulling early with the arms", "Swinging the bar forward", "Learn the positions with a coach before adding load."],
  row: ["Rocking the torso", "Jerking the weight", "Use a controlled reach and keep the trunk stable."],
  invertedRow: ["Letting hips sag", "Reaching with the chin", "Check the support first and choose an angle you can control."],
  pullUp: ["Kicking for momentum", "Dropping from the top", "Use a secure bar or handles and a stable step for mounting and dismounting."],
  scapularPull: ["Bending the elbows", "Swinging the legs", "Keep the movement small and avoid forcing a deep hang."],
  pulldown: ["Leaning back excessively", "Pulling behind the neck", "Keep the resistance in front of you and return slowly."],
  pullover: ["Bending the elbows to move the load", "Arching the lower back", "Use a light load and stop before the shoulders feel strained."],
  shrug: ["Rolling the shoulders", "Bending the elbows", "Move the shoulder blades slowly without jerking the neck."],
  hang: ["Swinging the legs", "Holding to grip failure", "Keep a step within reach and release before your grip fails."],
  extension: ["Bouncing at the bottom", "Arching past neutral", "Check the ankle pads and stop when the body forms a straight line."],
} as const;

type Pattern = keyof typeof cues;
const patterns: Record<string, Pattern> = {
  "Conventional Deadlift": "hinge",
  "Sumo Deadlift": "hinge",
  "Trap Bar Deadlift": "hinge",
  "Deficit Deadlift": "hinge",
  "Clean Pull": "explosivePull",
  "Barbell Bent-Over Row": "row",
  "Underhand Barbell Row": "row",
  "Overhand Dumbbell Row": "row",
  "Underhand Dumbbell Row": "row",
  "Single-Arm Dumbbell Row": "row",
  "Chest-Supported Dumbbell Row": "row",
  "Seated Cable Row": "row",
  "Close-Grip Seated Cable Row": "row",
  "Wide-Grip Seated Cable Row": "row",
  "Machine Row": "row",
  "Lat Pulldown - Overhand Grip": "pulldown",
  "Lat Pulldown - Underhand Grip": "pulldown",
  "Close-Grip Lat Pulldown": "pulldown",
  "Neutral-Grip Lat Pulldown": "pulldown",
  "Pull-ups": "pullUp",
  "Weighted Pull-ups": "pullUp",
  "Chin-ups": "pullUp",
  "Wide-Grip Pull-ups": "pullUp",
  "Commando Pull-ups": "pullUp",
  "Australian Pull-ups": "invertedRow",
  "Straight-Arm Pulldown": "pullover",
  "Barbell Shrugs": "shrug",
  "Dumbbell Shrugs": "shrug",
  "Cable Shrugs": "shrug",
  "Dead Hang": "hang",
  "Pendlay Row": "row",
  "Smith Machine Bent-Over Row": "row",
  "Landmine T-Bar Row": "row",
  "Chest-Supported T-Bar Row": "row",
  "Single-Arm Seated Cable Row": "row",
  "Single-Arm Machine Row": "row",
  "Plate-Loaded High Row": "row",
  "Resistance Band Seated Row": "row",
  "Single-Arm Kettlebell Row": "row",
  "Renegade Row": "row",
  "Ring Rows": "invertedRow",
  "Meadows Row": "row",
  "Neutral-Grip Pull-ups": "pullUp",
  "Assisted Pull-ups": "pullUp",
  "Resistance Band Pull-ups": "pullUp",
  "Scapular Pull-ups": "scapularPull",
  "Half-Kneeling Single-Arm Lat Pulldown": "pulldown",
  "Resistance Band Lat Pulldown": "pulldown",
  "Dumbbell Pullover": "pullover",
  "Machine Pullover": "pullover",
  "Trap Bar Shrugs": "shrug",
  "Incline Dumbbell Shrugs": "shrug",
  "45-Degree Back Extension": "extension",
  "Barbell Rack Pull": "hinge",
};

const homeEquipment = new Set(["Dumbbell", "Dumbbells", "Kettlebell", "Resistance band", "Flat bench",
  "Incline bench", "Pull-up bar", "Parallel handles"]);
const bodyweightEquipment = new Set(["Pull-up bar", "Low bar", "Gymnastic rings"]);
const isolation = new Set<Pattern>(["shrug", "scapularPull", "pullover"]);

export function backMetadata(name: string) {
  const movementPattern = patterns[name];
  const [first, second, safety] = cues[movementPattern];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  const bodyweight = equipment.some(item => bodyweightEquipment.has(item));
  if (bodyweight) environments.push("Calisthenics");
  if (equipment.every(item => homeEquipment.has(item))) environments.push("Home");
  const safetyInstructions: string[] = [safety];
  if (equipment.includes("Resistance band")) safetyInstructions.push("Inspect the band and secure it before applying tension.");
  if (equipment.includes("Landmine")) safetyInstructions.push("Secure the pivot and check the plate collar before lifting.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const unilateral = name.includes("Single-Arm") || name === "Renegade Row" || name === "Meadows Row";
  const reps = (bodyweight && !equipment.includes("Dip belt")) || equipment.includes("Resistance band") || movementPattern === "extension";
  return {
    slug, environments, movementPattern, safetyInstructions,
    commonMistakes: [first, second],
    laterality: unilateral ? "Unilateral" : "Bilateral",
    mechanics: isolation.has(movementPattern) ? "Isolation" : "Compound",
    trackingType: movementPattern === "hang" ? "duration" : reps ? "repetitions" : "weight",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
