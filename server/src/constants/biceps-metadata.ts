import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  standard: ["Swinging the torso", "Lifting the elbows to finish", "Use a load you can lower smoothly with straight wrists."],
  hammer: ["Rotating the palms upward", "Using momentum", "Maintain a comfortable neutral grip and avoid bending the wrists."],
  supported: ["Lifting the upper arm from the support", "Bouncing out of the bottom", "Reduce the load and stop before the elbow is forced straight."],
  incline: ["Driving the elbows forward", "Lifting the back off the pad", "Set a comfortable bench angle and avoid forcing the arms behind the torso."],
  spider: ["Rowing the weight", "Lifting the chest from the pad", "Check the bench is stable and the weights clear its frame."],
  drag: ["Shrugging the shoulders", "Leaning back to gain height", "Keep the bar close and limit the rearward movement to a comfortable range."],
  behind: ["Rotating the torso", "Letting the cable pull the shoulder back", "Start close to the pulley with light resistance and a small shoulder stretch."],
  high: ["Dropping the elbows", "Pulling the handles behind the head", "Use equal light loads and keep the handles clear of the face."],
  suspended: ["Dropping the hips", "Pulling elbows back into a row", "Check both straps and anchors and begin with the torso nearly upright."],
} as const;

type Style = keyof typeof cues;
type Grip = "Supinated" | "Neutral" | "Angled" | "Rotating";
const curls: Record<string, [Style, Grip]> = {
  "Barbell Bicep Curl": ["standard", "Supinated"],
  "Dumbbell Bicep Curl": ["standard", "Rotating"],
  "Hammer Curl": ["hammer", "Neutral"],
  "Incline Dumbbell Curl": ["incline", "Supinated"],
  "Preacher Curl": ["supported", "Angled"],
  "EZ Bar Curl": ["standard", "Angled"],
  "Cable Bicep Curl": ["standard", "Supinated"],
  "Concentration Curl": ["supported", "Supinated"],
  "Alternating Dumbbell Curl": ["standard", "Rotating"],
  "Seated Dumbbell Curl": ["standard", "Supinated"],
  "Cross-Body Hammer Curl": ["hammer", "Neutral"],
  "Incline Hammer Curl": ["incline", "Neutral"],
  "Dumbbell Preacher Curl": ["supported", "Supinated"],
  "Machine Preacher Curl": ["supported", "Supinated"],
  "Cable Preacher Curl": ["supported", "Supinated"],
  "Barbell Preacher Curl": ["supported", "Supinated"],
  "Dumbbell Spider Curl": ["spider", "Supinated"],
  "EZ-Bar Spider Curl": ["spider", "Angled"],
  "Barbell Drag Curl": ["drag", "Supinated"],
  "Barbell Wall Curl": ["standard", "Supinated"],
  "Single-Arm Cable Curl": ["standard", "Supinated"],
  "Bayesian Cable Curl": ["behind", "Supinated"],
  "High Cable Curl": ["high", "Supinated"],
  "Rope Hammer Curl": ["hammer", "Neutral"],
  "Resistance Band Biceps Curl": ["standard", "Supinated"],
  "Resistance Band Hammer Curl": ["hammer", "Neutral"],
  "Kettlebell Biceps Curl": ["standard", "Neutral"],
  "Ring Biceps Curl": ["suspended", "Supinated"],
};

const oneArm = new Set(["Concentration Curl", "Alternating Dumbbell Curl", "Cross-Body Hammer Curl",
  "Dumbbell Preacher Curl", "Single-Arm Cable Curl", "Bayesian Cable Curl"]);
const portable = new Set(["Dumbbell", "Dumbbells", "Bench", "Incline bench", "Kettlebell", "Resistance band"]);

export function bicepsMetadata(name: string) {
  const [style, grip] = curls[name];
  const [first, second, safety] = cues[style];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  if (equipment.every(item => portable.has(item))) environments.push("Home");
  if (style === "suspended") environments.push("Calisthenics");
  const band = equipment.includes("Resistance band");
  const safetyInstructions: string[] = [safety];
  if (band) safetyInstructions.push("Check the band for damage and secure it under both feet before curling.");
  if (equipment.includes("Cable machine")) safetyInstructions.push("Check the attachment and guide the stack down gently.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    slug, environments, grip, movementPattern: "elbowFlexion", safetyInstructions,
    commonMistakes: [first, second],
    laterality: oneArm.has(name) ? "Unilateral" : "Bilateral",
    mechanics: name === "Barbell Drag Curl" ? "Compound" : "Isolation",
    trackingType: band || style === "suspended" ? "repetitions" : "weight",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
