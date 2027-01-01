import type { WorkoutProgram, ProgramExercise } from "./workout-programs";

const exercise = (name: string, reps = "8–12", unit?: "sec"): ProgramExercise => ({ name, sets: "2", reps, rest: 60, ...(unit ? { unit } : {}) });
const day = (number: number, title: string, exercises: ProgramExercise[]) => ({ day: number, title, exercises });

export const starterPrograms: WorkoutProgram[] = [
  {
    id: "home-foundations", title: "Home Foundations", level: "Beginner", goal: "Build a foundation", activityType: "GYM",
    description: "Two full-body sessions using bodyweight and floor space.", schedule: "Full body A · Rest · Full body B · Rest",
    rules: ["Choose a comfortable range of motion and stop before form breaks down.", "Leave a rest day between sessions. Add reps before adding sets."],
    days: [day(1, "Full body A", [exercise("Bodyweight Squat"), exercise("Push-up"), exercise("Glute Bridge"), exercise("Bird Dog"), exercise("Plank", "20–30", "sec")]),
      day(3, "Full body B", [exercise("Reverse Lunge"), exercise("Knee Push-up"), exercise("Superman Hold", "20–30", "sec"), exercise("Dead Bug"), exercise("Side Plank", "20–30", "sec")])],
  },
  {
    id: "calisthenics-foundations", title: "Calisthenics Foundations", level: "Beginner", goal: "Bodyweight strength", activityType: "GYM",
    description: "Build control with bodyweight movements. A pull-up station is needed.", schedule: "Strength A · Rest · Strength B · Rest",
    rules: ["Use assistance for pull-ups and a push-up variation you can control.", "Keep a rest day between sessions."],
    days: [day(1, "Strength A", [exercise("Push-up"), exercise("Assisted Pull-ups", "5–8"), exercise("Bodyweight Squat"), exercise("Plank", "20–30", "sec")]),
      day(3, "Strength B", [exercise("Knee Push-up"), exercise("Assisted Pull-ups", "5–8"), exercise("Reverse Lunge"), exercise("Glute Bridge"), exercise("Dead Bug")])],
  },
  {
    id: "functional-foundations", title: "Functional Foundations", level: "Beginner", goal: "Strength & conditioning", activityType: "GYM",
    description: "A foundation for CrossFit-style training with dumbbells and a rower.", schedule: "Strength A · Rest · Strength B · Rest",
    rules: ["Work at a controlled pace. Complete each movement before the next.", "Learn unfamiliar lifts with a qualified coach before increasing load or speed."],
    days: [day(1, "Squat & push", [exercise("Goblet Squat"), exercise("Dumbbell Floor Press"), exercise("Overhand Dumbbell Row"), exercise("Plank", "20–30", "sec")]),
      day(3, "Hinge & carry", [exercise("Dumbbell Romanian Deadlift"), exercise("Seated Dumbbell Shoulder Press"), exercise("Farmer's Walk", "30", "sec"), exercise("Cycling", "60", "sec")])],
  },
];

// Each plan needs only the listed equipment and floor space.
const homeStrengthPlans: [string, string, string[], string[]][] = [
  ["dumbbells", "Home Dumbbell Basics", ["Goblet Squat", "Dumbbell Floor Press", "Single-Arm Dumbbell Row", "Plank"], ["Dumbbell Romanian Deadlift", "Seated Dumbbell Shoulder Press", "Dumbbell Bicep Curl", "Dead Bug"]],
  ["kettlebells", "Home Kettlebell Basics", ["Kettlebell Deadlift", "Kettlebell Floor Press", "Single-Arm Kettlebell Row", "Plank"], ["Kettlebell Deadlift", "Reverse Lunges", "Single-Arm Kettlebell Row", "Dead Bug"]],
  ["bands", "Home Resistance Band Basics", ["Bodyweight Squats", "Resistance Band Chest Press", "Resistance Band Seated Row", "Plank"], ["Reverse Lunges", "Resistance Band Shoulder Press", "Resistance Band Pull-Apart", "Dead Bug"]],
  ["barbell", "Home Barbell Basics", ["Romanian Deadlift", "Barbell Bent-Over Row", "Knee Push-ups", "Plank"], ["Romanian Deadlift", "Barbell Bent-Over Row", "Bodyweight Squats", "Dead Bug"]],
];
export const homeStrengthPrograms: WorkoutProgram[] = homeStrengthPlans.map(([id, title, a, b]) => ({
  id: `home-${id}`, title, level: "Beginner", goal: "Build a foundation", activityType: "GYM",
  description: "Two full-body sessions using one type of equipment and floor space.", schedule: "Full body A · Rest · Full body B · Rest",
  rules: ["Choose a load you can control and leave a few reps in reserve.", "Rest at least one day between sessions. Check equipment and anchor bands securely before use."],
  days: [day(1, "Full body A", a.map(name => exercise(name, name === "Plank" ? "20–30" : "8–12", name === "Plank" ? "sec" : undefined))),
    day(3, "Full body B", b.map(name => exercise(name)))],
}));
