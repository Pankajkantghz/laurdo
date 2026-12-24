import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  press: ["Gripping too narrowly", "Flaring the elbows", "Use a stable setup and keep wrists stacked above elbows."],
  lying: ["Swinging the upper arms", "Dropping the weight toward the face", "Use light resistance, control the descent and keep the load clear of your head."],
  overhead: ["Arching the lower back", "Forcing the elbows inward", "Choose a comfortable overhead range and keep the load under control."],
  pushdown: ["Leaning over the handle", "Moving the elbows forward", "Use a load you can control without snapping the elbows straight."],
  dip: ["Dropping too deep", "Shrugging the shoulders", "Check your supports and stop before the shoulders feel strained."],
  kickback: ["Swinging the shoulder", "Dropping the elbow", "Keep a steady hinge and choose a light load."],
  machine: ["Lifting the elbows from the pad", "Letting the stack drop", "Check elbow alignment with the machine pivot before adding resistance."],
  bodyweight: ["Letting the hips sag", "Dropping the head onto the bar", "Test the bar for stability and start with a high support."],
} as const;

type Pattern = keyof typeof cues;
type Grip = "Overhand" | "Underhand" | "Neutral" | "Angled" | "Two-handed";
const movements: Record<string, [Pattern, Grip]> = {
  "Barbell Skull Crusher": ["lying", "Overhand"],
  "Dumbbell Skull Crusher": ["lying", "Neutral"],
  "Overhead Dumbbell Triceps Extension": ["overhead", "Two-handed"],
  "Single-Arm Dumbbell Triceps Extension": ["overhead", "Neutral"],
  "Overhead Barbell Triceps Extension": ["overhead", "Overhand"],
  "Overhead Cable Triceps Extension": ["overhead", "Neutral"],
  "Rope Triceps Pushdown": ["pushdown", "Neutral"],
  "Straight Bar Triceps Pushdown": ["pushdown", "Overhand"],
  "Reverse-Grip Triceps Pushdown": ["pushdown", "Underhand"],
  "Bench Dips": ["dip", "Overhand"],
  "Close-Grip Bench Press": ["press", "Overhand"],
  "Smith Machine Close-Grip Bench Press": ["press", "Overhand"],
  "Close-Grip Barbell Floor Press": ["press", "Overhand"],
  "Close-Grip Dumbbell Bench Press": ["press", "Neutral"],
  "EZ-Bar Skull Crusher": ["lying", "Angled"],
  "Incline Dumbbell Skull Crusher": ["lying", "Neutral"],
  "Lying Cable Triceps Extension": ["lying", "Overhand"],
  "Single-Arm Dumbbell Skull Crusher": ["lying", "Neutral"],
  "Dumbbell Triceps Kickback": ["kickback", "Neutral"],
  "Cable Triceps Kickback": ["kickback", "Neutral"],
  "Single-Arm Cable Triceps Pushdown": ["pushdown", "Overhand"],
  "V-Bar Triceps Pushdown": ["pushdown", "Angled"],
  "EZ-Bar Overhead Triceps Extension": ["overhead", "Angled"],
  "Single-Arm Overhead Cable Triceps Extension": ["overhead", "Neutral"],
  "Resistance Band Triceps Pushdown": ["pushdown", "Neutral"],
  "Resistance Band Overhead Triceps Extension": ["overhead", "Neutral"],
  "Parallel Bar Triceps Dips": ["dip", "Neutral"],
  "Seated Dip Machine": ["dip", "Neutral"],
  "Machine Triceps Extension": ["machine", "Neutral"],
  "Bodyweight Triceps Extension": ["bodyweight", "Overhand"],
};

const portable = new Set(["Dumbbell", "Dumbbells", "Bench", "Incline bench", "Flat bench", "Resistance band"]);
const calisthenics = new Set(["Parallel Bar Triceps Dips", "Bench Dips", "Bodyweight Triceps Extension"]);

export function tricepsMetadata(name: string) {
  const [movementPattern, grip] = movements[name];
  const [first, second, safety] = cues[movementPattern];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  if (equipment.every(item => portable.has(item))) environments.push("Home");
  if (calisthenics.has(name)) environments.push("Calisthenics");
  const safetyInstructions: string[] = [safety];
  const band = equipment.includes("Resistance band");
  if (band) safetyInstructions.push("Check the band and its anchor before stretching it.");
  if (equipment.includes("Cable machine")) safetyInstructions.push("Check the attachment and control the stack on the return.");
  if (equipment.includes("Rack") || equipment.includes("Smith machine")) safetyInstructions.push("Test the safety stops before loading the bar.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    slug, environments, grip, movementPattern, safetyInstructions,
    commonMistakes: [first, second],
    laterality: name.startsWith("Single-Arm") || movementPattern === "kickback" ? "Unilateral" : "Bilateral",
    mechanics: movementPattern === "press" || movementPattern === "dip" ? "Compound" : "Isolation",
    trackingType: band || calisthenics.has(name) ? "repetitions" : "weight",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
