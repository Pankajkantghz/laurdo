import admin from "../features/admin/admin.route";
import { Router } from "express";
import auth from "../features/auth/auth.route";
import exercises from "../features/exercises/exercise.route";
import workouts from "../features/workouts/workout.route";
import reports from "../features/insights/report.route";
import habits from "../features/habits/habit.route";
import runs from "../features/runs/run.route";

export default () => {
  const api = Router();
  auth(api);
  exercises(api);
  workouts(api);
  reports(api);
  habits(api);
  runs(api);
  admin(api);

  return api;
};
