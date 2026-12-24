import type { ProgramExercise, WorkoutProgram } from "./workout-programs";

const lift = (name: string, sets = "3", reps = "8–12", rest = 90, note?: string): ProgramExercise =>
  ({ name, sets, reps, rest, ...(note ? { note } : {}) });
const timed = (name: string, seconds = "30", sets = "2"): ProgramExercise =>
  ({ name, sets, reps: seconds, rest: 45, unit: "sec" });
const commonRules = ["Choose a load you can control and leave a few reps in reserve.", "Rest at least one day between sessions that train the same muscles."];

export const additionalPrograms: WorkoutProgram[] = [
  {
    id: "gym-two-day", title: "Two-Day Gym Strength", level: "Beginner", goal: "Build strength", activityType: "GYM",
    description: "Two full-body gym sessions for a busy week.", schedule: "Full body A · Rest · Full body B",
    rules: commonRules,
    days: [
      { day: 1, title: "Full body A", exercises: [lift("Leg Press", "2"), lift("Flat Dumbbell Press", "2"), lift("Lat Pulldown - Overhand Grip", "2"), lift("Glute Bridge", "2"), timed("Plank")] },
      { day: 4, title: "Full body B", exercises: [lift("Goblet Squat", "2"), lift("Dumbbell Romanian Deadlift", "2"), lift("Seated Dumbbell Shoulder Press", "2"), lift("Seated Cable Row", "2"), lift("Dead Bug", "2", "8–10", 60, "Per side")] },
    ],
  },
  {
    id: "dumbbell-three-day", title: "Dumbbell Full Body", level: "Intermediate", goal: "Build muscle", activityType: "GYM",
    description: "Three varied sessions using dumbbells and a bench.", schedule: "Full body A · Rest · Full body B · Rest · Full body C",
    rules: [...commonRules, "For single-arm or single-leg movements, complete the target reps on each side."],
    days: [
      { day: 1, title: "Full body A", exercises: [lift("Goblet Squat"), lift("Flat Dumbbell Press"), lift("Single-Arm Dumbbell Row"), lift("Dumbbell Romanian Deadlift"), timed("Plank")] },
      { day: 3, title: "Full body B", exercises: [lift("Walking Lunges"), lift("Incline Dumbbell Press"), lift("Overhand Dumbbell Row"), lift("Dumbbell Lateral Raise"), lift("Dumbbell Bicep Curl")] },
      { day: 5, title: "Full body C", exercises: [lift("Bulgarian Split Squat"), lift("Dumbbell Romanian Deadlift"), lift("Seated Dumbbell Shoulder Press"), lift("Single-Arm Dumbbell Row"), lift("Dumbbell Triceps Kickback")] },
    ],
  },
  {
    id: "machines-foundation", title: "Gym Machine Basics", level: "Beginner", goal: "Build a foundation", activityType: "GYM",
    description: "A simple two-day plan using common gym machines.", schedule: "Full body A · Rest · Full body B",
    rules: [...commonRules, "Adjust each machine to fit and move through a comfortable range."],
    days: [
      { day: 1, title: "Full body A", exercises: [lift("Leg Press", "2"), lift("Seated Cable Row", "2"), lift("Leg Extension", "2"), lift("Lat Pulldown - Overhand Grip", "2"), lift("Cable Crunch", "2")] },
      { day: 4, title: "Full body B", exercises: [lift("Leg Press", "2"), lift("Seated Leg Curl", "2"), lift("Seated Cable Row", "2"), lift("Standing Calf Raise", "2"), timed("Plank")] },
    ],
  },
  {
    id: "home-three-day", title: "Home Bodyweight Routine", level: "Beginner", goal: "Build a habit", activityType: "GYM",
    description: "Three short sessions with no equipment.", schedule: "Full body · Rest · Lower & core · Rest · Upper & core",
    rules: [...commonRules, "Use the easier variation whenever you need it; work at a steady pace."],
    days: [
      { day: 1, title: "Full body", exercises: [lift("Bodyweight Squats", "2"), lift("Knee Push-ups", "2"), lift("Glute Bridge", "2"), lift("Bird Dog", "2", "8–10", 45, "Per side"), timed("Plank", "20–30")] },
      { day: 3, title: "Lower & core", exercises: [lift("Bodyweight Squats", "2"), lift("Walking Lunges", "2", "8–10", 60, "Per leg"), lift("Glute Bridge", "2"), lift("Dead Bug", "2", "8–10", 45, "Per side"), timed("Side Plank", "20", "2")] },
      { day: 5, title: "Upper & core", exercises: [lift("Knee Push-ups", "2"), lift("Bird Dog", "2", "8–10", 45, "Per side"), lift("Reverse Crunch", "2"), timed("Plank", "20–30"), lift("Mountain Climbers", "2", "10–12", 60, "Per side")] },
    ],
  },
  {
    id: "calisthenics-three-day", title: "Calisthenics Strength", level: "Intermediate", goal: "Bodyweight strength", activityType: "GYM",
    description: "Three bodyweight sessions using a pull-up bar.", schedule: "Push & legs · Rest · Pull & core · Rest · Full body",
    rules: [...commonRules, "Use assisted pull-ups or knee push-ups as needed to keep form controlled."],
    days: [
      { day: 1, title: "Push & legs", exercises: [lift("Diamond Push-ups"), lift("Pike Push-ups"), lift("Bulgarian Split Squat", "3", "8–10", 90, "Per leg"), lift("Glute Bridge"), timed("Plank")] },
      { day: 3, title: "Pull & core", exercises: [lift("Assisted Pull-ups"), lift("Bodyweight Squats"), lift("Reverse Crunch"), lift("Bird Dog", "2", "8–10", 45, "Per side"), timed("Side Plank", "20–30")] },
      { day: 5, title: "Full body", exercises: [lift("Assisted Pull-ups"), lift("Knee Push-ups"), lift("Walking Lunges", "3", "8–10", 90, "Per leg"), lift("Glute Bridge"), timed("Plank")] },
    ],
  },
];
