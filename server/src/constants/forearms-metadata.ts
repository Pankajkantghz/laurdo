import { exerciseGuides } from "./exercise-guides.js";

const cues = {
  carry: ["Leaning to one side", "Swinging the load", "Clear the walking path and set the load down before grip fades."],
  flexion: ["Bending the elbows", "Rolling the bar onto fingertips", "Keep a closed grip and use a comfortable wrist range."],
  extension: ["Lifting the forearms", "Jerking the wrists", "Start light and avoid forcing the wrist backward."],
  curl: ["Swinging the torso", "Letting wrists buckle", "Choose a load you can lower with straight wrists."],
  pinch: ["Resting the plate on the leg", "Bending the wrist", "Keep the plate clear of toes and stop before it slips."],
  roll: ["Shrugging the shoulders", "Letting the cord unwind freely", "Inspect the cord and keep the weight clear of feet."],
  squeeze: ["Bending the wrist", "Releasing the spring abruptly", "Use a manageable spring tension and avoid pinching the palm."],
  spread: ["Bending the wrist", "Snapping the fingers together", "Inspect the loop and use light resistance."],
};

const movements: Record<string, [keyof typeof cues, string, "Unilateral"?]> = {
  "Farmer's Walk": ["carry", "Neutral"],
  "Suitcase Carry": ["carry", "Neutral", "Unilateral"],
  "Trap Bar Carry": ["carry", "Neutral"],
  "Wrist Curl": ["flexion", "Underhand"],
  "Dumbbell Wrist Curl": ["flexion", "Underhand", "Unilateral"],
  "Cable Wrist Curl": ["flexion", "Underhand"],
  "Behind-the-Back Barbell Wrist Curl": ["flexion", "Overhand"],
  "Reverse Wrist Curl": ["extension", "Overhand"],
  "Reverse Dumbbell Wrist Curl": ["extension", "Overhand", "Unilateral"],
  "Reverse Cable Wrist Curl": ["extension", "Overhand"],
  "Reverse Barbell Curl": ["curl", "Overhand"],
  "Reverse Dumbbell Curl": ["curl", "Overhand"],
  "Reverse EZ Bar Curl": ["curl", "Angled overhand"],
  "Reverse Cable Curl": ["curl", "Overhand"],
  "Plate Pinch Hold": ["pinch", "Pinch", "Unilateral"],
  "Wrist Roller": ["roll", "Overhand"],
  "Hand Gripper Squeeze": ["squeeze", "Crush", "Unilateral"],
  "Banded Finger Extension": ["spread", "Open hand", "Unilateral"],
};

const portable = new Set(["Dumbbell", "Dumbbells", "Bench", "Hand gripper", "Finger resistance band", "Weight plate", "Wrist roller"]);

export function forearmsMetadata(name: string) {
  const [movementPattern, grip, laterality = "Bilateral"] = movements[name];
  const [first, second, safety] = cues[movementPattern];
  const { equipment } = exerciseGuides[name];
  const environments = ["Gym"];
  if (equipment.every(item => portable.has(item))) environments.push("Home");
  const safetyInstructions: string[] = [safety];
  if (equipment.includes("Cable machine")) safetyInstructions.push("Secure the attachment and control the return.");
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const trackingType = movementPattern === "carry" ? "distance"
    : movementPattern === "pinch" ? "duration"
    : movementPattern === "spread" || movementPattern === "squeeze" ? "repetitions" : "weight";
  return {
    slug, environments, grip, movementPattern, safetyInstructions, laterality, trackingType,
    commonMistakes: [first, second],
    mechanics: movementPattern === "carry" ? "Compound" : "Isolation",
    animationUrl: `/exercises/${slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
