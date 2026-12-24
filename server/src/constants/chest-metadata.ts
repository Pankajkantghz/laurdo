import { exerciseGuides } from "./exercise-guides.js";

const techniques = {
  press: {
    commonMistakes: ["Bending the wrists back", "Letting the elbows flare excessively"],
    safetyInstructions: ["Use a controllable load and stop short of painful shoulder extension."],
  },
  fly: {
    commonMistakes: ["Turning the fly into a press", "Forcing the bottom stretch"],
    safetyInstructions: ["Use light resistance and maintain a soft elbow bend throughout the arc."],
  },
  dip: {
    commonMistakes: ["Swinging the legs", "Dropping too far between the handles"],
    safetyInstructions: ["Use stable supports and limit depth to a range you can reverse smoothly."],
  },
  pushUp: {
    commonMistakes: ["Letting the lower back sag", "Reaching forward with the chin"],
    safetyInstructions: ["Use a non-slip surface and reduce the load if you lose trunk control."],
  },
} as const;

type Pattern = keyof typeof techniques;
type Environment = "Gym" | "Calisthenics" | "Home";
const gym: Environment[] = ["Gym"];
const portable: Environment[] = ["Gym", "Home"];
const bars: Environment[] = ["Gym", "Calisthenics"];
const bodyweight: Environment[] = ["Gym", "Calisthenics", "Home"];

// Environments describe suitable settings, subject to having the listed equipment.
const movements: Record<string, [Pattern, Environment[], "Upper" | "Lower" | "General"]> = {
  "Barbell Bench Press": ["press", gym, "General"],
  "Incline Barbell Bench Press": ["press", gym, "Upper"],
  "Decline Barbell Bench Press": ["press", gym, "Lower"],
  "Flat Dumbbell Press": ["press", portable, "General"],
  "Incline Dumbbell Press": ["press", portable, "Upper"],
  "Decline Dumbbell Press": ["press", gym, "Lower"],
  "Flat Machine Chest Press": ["press", gym, "General"],
  "Incline Machine Chest Press": ["press", gym, "Upper"],
  "Decline Machine Chest Press": ["press", gym, "Lower"],
  "Cable Chest Fly": ["fly", gym, "General"],
  "Low-to-High Cable Fly": ["fly", gym, "Upper"],
  "High-to-Low Cable Fly": ["fly", gym, "Lower"],
  "Dumbbell Chest Fly": ["fly", portable, "General"],
  "Incline Dumbbell Fly": ["fly", portable, "Upper"],
  "Pec Deck Fly": ["fly", gym, "General"],
  "Chest Dips": ["dip", bars, "Lower"],
  "Weighted Dips": ["dip", bars, "Lower"],
  "Standard Push-ups": ["pushUp", bodyweight, "General"],
  "Diamond Push-ups": ["pushUp", bodyweight, "General"],
  "Archer Push-ups": ["pushUp", bodyweight, "General"],
  "Plyometric Push-ups": ["pushUp", bodyweight, "General"],
  "Hindu Push-ups (Dand)": ["pushUp", bodyweight, "General"],
  "Smith Machine Bench Press": ["press", gym, "General"],
  "Incline Smith Machine Bench Press": ["press", gym, "Upper"],
  "Decline Smith Machine Bench Press": ["press", gym, "Lower"],
  "Barbell Floor Press": ["press", gym, "General"],
  "Dumbbell Floor Press": ["press", portable, "General"],
  "Single-Arm Dumbbell Bench Press": ["press", portable, "General"],
  "Dumbbell Squeeze Press": ["press", portable, "General"],
  "Decline Dumbbell Fly": ["fly", gym, "Lower"],
  "Standing Cable Chest Press": ["press", gym, "General"],
  "Single-Arm Cable Chest Press": ["press", gym, "General"],
  "Flat Bench Cable Fly": ["fly", gym, "General"],
  "Incline Cable Fly": ["fly", gym, "Upper"],
  "Resistance Band Chest Press": ["press", portable, "General"],
  "Resistance Band Chest Fly": ["fly", portable, "General"],
  "Kettlebell Floor Press": ["press", portable, "General"],
  "Plate Squeeze Press": ["press", portable, "General"],
  "Incline Push-ups": ["pushUp", bodyweight, "Lower"],
  "Decline Push-ups": ["pushUp", bodyweight, "Upper"],
  "Knee Push-ups": ["pushUp", bodyweight, "General"],
  "Resistance Band Push-ups": ["pushUp", bodyweight, "General"],
  "Ring Push-ups": ["pushUp", bars, "General"],
  "Ring Chest Fly": ["fly", bars, "General"],
  "Ring Dips": ["dip", bars, "Lower"],
  "Assisted Chest Dips": ["dip", gym, "Lower"],
};

export function chestMetadata(name: string) {
  const [movementPattern, environments, emphasis] = movements[name];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  const equipment = exerciseGuides[name].equipment;
  const externalLoad = equipment.some(item => !["Bodyweight", "Bench", "Gymnastic rings", "Parallel bars", "Resistance band"].includes(item));
  const safetyInstructions: string[] = [...techniques[movementPattern].safetyInstructions];
  if (equipment.includes("Resistance band")) safetyInstructions.push("Inspect the band for damage and secure it before loading.");
  if (equipment.includes("Gymnastic rings")) safetyInstructions.push("Check the anchors and strap locks before taking your weight.");
  if (equipment.includes("Barbell") || equipment.includes("Smith machine")) safetyInstructions.push("Test safety stops with the empty bar before adding plates.");
  return {
    slug, environments, movementPattern, emphasis,
    commonMistakes: techniques[movementPattern].commonMistakes,
    safetyInstructions,
    laterality: name.startsWith("Single-Arm") || name === "Archer Push-ups" ? "Unilateral" : "Bilateral",
    mechanics: movementPattern === "fly" ? "Isolation" : "Compound",
    trackingType: externalLoad ? "weight" : "repetitions",
    animationUrl: `/exercises/${name === "Barbell Bench Press" ? "bench-barbell" : slug}.webp`,
    source: "Laurdo",
    verificationStatus: "PENDING_HUMAN_REVIEW",
  };
}
