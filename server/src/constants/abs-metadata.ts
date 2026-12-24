import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  flexion: ["Pulling the neck", "Using momentum", "Use a comfortable range and lower the torso slowly."],
  legRaise: ["Swinging the legs", "Arching the back", "Keep the pelvis controlled and shorten the range if needed."],
  antiExtension: ["Letting the hips sag", "Holding the breath", "Shorten the lever or stop when you lose trunk control."],
  antiRotation: ["Turning the hips", "Shifting the ribs sideways", "Keep the pelvis level and reduce the reach if you twist."],
  rotation: ["Forcing the end range", "Rushing the return", "Use a controlled range and avoid twisting against fixed knees."],
  lateralFlexion: ["Twisting forward", "Sliding the hips sideways", "Use a small range without bouncing."],
  lateralHold: ["Dropping the hips", "Collapsing onto the shoulder", "Stack the supporting elbow under the shoulder."],
  extension: ["Throwing the head back", "Lifting too high", "Use a small lift with the neck aligned."],
  support: ["Shrugging the shoulders", "Using a leg swing", "Use stable handles and bend the knees to reduce the load."],
  getUp: ["Losing the overhead position", "Rushing transitions", "Practice each stage unloaded with a coach before adding weight."],
};

const patterns: Record<string, keyof typeof cues> = {
  Crunches: "flexion", "Cable Crunch": "flexion", "Reverse Crunch": "flexion",
  "V-Ups": "flexion", "Sit-Up": "flexion", "Toe Touch Crunch": "flexion",
  "Decline Sit-Up": "flexion", "Machine Abdominal Crunch": "flexion",
  "Hanging Leg Raise": "legRaise", "Hanging Knee Raises": "legRaise",
  "Lying Leg Raises": "legRaise", "Captain Chair Knee Raise": "legRaise",
  "Stability Ball Knee Tuck": "legRaise", "L-Sit": "support",
  Plank: "antiExtension", "Dead Bug": "antiExtension", "Hollow Body Hold": "antiExtension",
  "Ab Wheel Rollout": "antiExtension", "Stability Ball Rollout": "antiExtension",
  "Pallof Press": "antiRotation", "Bird Dog": "antiRotation", "Plank Shoulder Taps": "antiRotation",
  "Russian Twists": "rotation", "Cable Woodchops": "rotation", "Landmine Rotation": "rotation",
  "Medicine Ball Rotational Throw": "rotation", "Bicycle Crunch": "rotation",
  "Cable Low-to-High Woodchop": "rotation", "Side Plank": "lateralHold",
  "Heel Taps": "lateralFlexion", "Dumbbell Side Bend": "lateralFlexion",
  "Superman Hold": "extension", "Turkish Get-Up": "getUp",
};

const holds = new Set(["Plank", "Side Plank", "L-Sit", "Superman Hold", "Hollow Body Hold"]);
const alternating = new Set(["Bicycle Crunch", "Heel Taps", "Dead Bug", "Bird Dog", "Plank Shoulder Taps", "Russian Twists", "Landmine Rotation"]);
const unilateral = new Set(["Side Plank", "Dumbbell Side Bend", "Turkish Get-Up"]);
const isolation = new Set(["Crunches", "Cable Crunch", "Reverse Crunch", "Machine Abdominal Crunch", "Toe Touch Crunch", "Dumbbell Side Bend", "Heel Taps"]);
const portable = new Set(["Bodyweight", "Pull-up bar", "Parallettes", "Dumbbell", "Kettlebell", "Stability ball", "Ab wheel"]);
const bodyweight = new Set(["Bodyweight", "Pull-up bar", "Parallettes", "Vertical knee raise station", "Decline bench", "Stability ball", "Ab wheel"]);

export function absMetadata(name: string) {
  const movementPattern = patterns[name];
  const [first, second, safety] = cues[movementPattern];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  if (equipment.every(item => portable.has(item))) environments.push("Home");
  if (equipment.some(item => ["Bodyweight", "Pull-up bar", "Parallettes", "Vertical knee raise station"].includes(item))) environments.push("Calisthenics");
  const safetyInstructions: string[] = [safety];
  if (equipment.includes("Pull-up bar")) safetyInstructions.push("Check the bar and stop before your grip fails.");
  if (equipment.includes("Stability ball")) safetyInstructions.push("Use a non-slip surface with clear space around the ball.");
  if (equipment.includes("Cable machine")) safetyInstructions.push("Check the attachment and control the stack.");
  if (equipment.includes("Throwing wall")) safetyInstructions.push("Use a wall rated for throws and keep the rebound area clear.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    slug, environments, movementPattern, safetyInstructions,
    commonMistakes: [first, second],
    laterality: alternating.has(name) ? "Alternating" : unilateral.has(name) ? "Unilateral" : "Bilateral",
    mechanics: isolation.has(name) ? "Isolation" : "Compound",
    trackingType: holds.has(name) ? "duration" : equipment.every(item => bodyweight.has(item)) ? "repetitions" : "weight",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
