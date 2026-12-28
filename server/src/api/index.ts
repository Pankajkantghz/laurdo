import targets from "../features/nutrition/targets.route";
import weights from "../features/weight/weight.route";
import meals from "../features/nutrition/meal.route";
import measurement from "../features/nutrition/measurement.route";
import foods from "../features/nutrition/food.route";
import recipes from "../features/nutrition/recipe.route";
import dietPlan from "../features/nutrition/diet-plan.route";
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
  foods(api);
  recipes(api);
  dietPlan(api);
  meals(api);
  weights(api);
  targets(api);
  measurement(api);
  habits(api);
  runs(api);
  admin(api);

  return api;
};
