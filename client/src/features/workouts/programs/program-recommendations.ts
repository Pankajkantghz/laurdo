import { workoutPrograms } from "./workout-programs";

export type TrainingPreferences = {
  goal: "MUSCLE" | "STRENGTH" | "FITNESS" | "CONSISTENCY";
  experience: "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  workoutType: "GYM" | "HOME" | "CALISTHENICS" | "CROSSFIT";
  gender?: "MAN" | "WOMAN" | "NON_BINARY" | "ANOTHER" | "PREFER_NOT";
};

// Match stated training preferences; measurements do not determine ability or load.
export const recommendedPrograms = (preferences: TrainingPreferences) => {
  const styleProgram = { HOME: "home-foundations", CALISTHENICS: "calisthenics-foundations", CROSSFIT: "functional-foundations" };
  const ids = preferences.workoutType !== "GYM" ? [styleProgram[preferences.workoutType]]
    : preferences.experience === "BEGINNER" ? ["fullbody"]
    : preferences.goal === "STRENGTH" ? ["strength", "ulul"]
    : preferences.goal === "MUSCLE" ? ["ulul", ...(preferences.experience === "ADVANCED" ? ["hypertrophy-matrix-ppl"] : ["fullbody"])]
    : ["fullbody", "strength"];
  return ids.flatMap(id => { const program = workoutPrograms.find(item => item.id === id); return program ? [program] : []; });
};
