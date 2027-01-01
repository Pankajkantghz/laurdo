import { workoutPrograms } from "./workout-programs";

export type TrainingPreferences = {
  goal: "MUSCLE" | "STRENGTH" | "FITNESS" | "CONSISTENCY";
  experience: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  workoutType: "GYM" | "HOME" | "CALISTHENICS" | "CROSSFIT";
  gender?: "MAN" | "WOMAN" | "NON_BINARY" | "ANOTHER" | "PREFER_NOT";
};
export type HomeEquipment = "dumbbells" | "barbell" | "kettlebells" | "bands" | "pullup" | "bench" | "machines";

// Match stated training preferences; measurements do not determine ability or load.
export const recommendedPrograms = (preferences: TrainingPreferences, homeEquipment: HomeEquipment[] = [], options?: {
  equipment?: "full" | "barbell" | "dumbbells" | "machines" | "home" | "none" | "kettlebells" | "bands" | "pullup";
  style?: "full" | "upperLower" | "ppl" | "auto";
}) => {
  const styleProgram = { HOME: "home-foundations", CALISTHENICS: "calisthenics-foundations", CROSSFIT: "functional-foundations" };
  const homePlan = (["dumbbells", "kettlebells", "bands", "barbell"] as const).find(item => homeEquipment.includes(item));
  const equipmentPlan = options?.equipment === "dumbbells" ? "home-dumbbells" : options?.equipment === "barbell" ? "home-barbell" : options?.equipment === "machines" ? "machines-foundation" : undefined;
  const stylePlan = options?.style === "full" ? "fullbody" : options?.style === "upperLower" ? "ulul" : options?.style === "ppl" ? "hypertrophy-matrix-ppl" : undefined;
  const ids = preferences.workoutType === "GYM" && equipmentPlan ? [equipmentPlan]
    : preferences.workoutType === "GYM" && stylePlan ? [stylePlan]
    : preferences.workoutType === "HOME" && homePlan ? [`home-${homePlan}`]
    : preferences.workoutType !== "GYM" ? [styleProgram[preferences.workoutType]]
    : preferences.experience === "BEGINNER" ? ["fullbody"]
    : preferences.goal === "STRENGTH" ? ["strength", "ulul"]
    : preferences.goal === "MUSCLE" ? ["ulul", ...(preferences.experience === "ADVANCED" ? ["hypertrophy-matrix-ppl"] : ["fullbody"])]
    : ["fullbody", "strength"];
  return ids.flatMap(id => { const program = workoutPrograms.find(item => item.id === id); return program ? [program] : []; });
};
