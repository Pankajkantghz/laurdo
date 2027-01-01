import assert from "node:assert/strict";
import test from "node:test";
import { activityTypes } from "../src/lib/activity-types.ts";
import { pathOf, resolvePath, returnFrom, safeReturnPath, trainingPath } from "../src/lib/routes.ts";

test("all Training tabs and activities have stable URLs", () => {
  for (const sport of ["all", ...activityTypes.map(item => item.id)]) {
    for (const view of ["completed", "scheduled", "saved", "programs"]) {
      const path = trainingPath(sport, view);
      assert.equal(resolvePath(path), path);
      assert.equal(resolvePath(path + "/"), path);
    }
  }
  assert.equal(trainingPath("all"), "/workouts");
  assert.equal(resolvePath("/workouts/gym/routines"), "/workouts/gym/saved");
  assert.equal(resolvePath("/workouts/scheduled"), "/workouts/all/scheduled");
});

test("aliases and child routes preserve the destination and case-sensitive IDs", () => {
  const routes = {
    "/activities": "/workouts",
    "/runs": "/insights/runs",
    "/progress": "/insights",
    "/progress/run/": "/insights/runs",
    "/insights/walk": "/insights/walk",
    "/insights/steps": "/insights/walk",
    "/activity": "/workouts",
    "/profile/progress": "/profile",
    "/profile/activities": "/profile/activities",
    "/LOG/GYM/": "/workouts/gym/discover",
    "/log/run": "/running",
    "/LOG/WALK/": "/walking",
    "/walking": "/walking",
    "/walk-tracker/": "/walk-tracker",
    "/log/cycling": "/cycling",
    "/log/hiking": "/hiking",
    "/log/skating": "/skating",
    "/log/swimming": "/swimming",
    "/log/rowing": "/rowing",
    "/log/session/new": "/log/session/new",
    "/row-tracker/": "/row-tracker",
    "/workouts/session/CaseID/": "/workouts/session/CaseID",
    "/activities/workout/Abc": "/activities/workout/Abc",
    "/activities/run/R1": "/activities/run/R1",
    "/run-tracker/": "/run-tracker",
    "/insights/nutrition/macros": "/insights/nutrition/macros",
    "/insights/nutrition/micros": "/insights/nutrition/micros",
    "/nutrition/weight/add": "/nutrition/weight/add",
    "/nutrition/food/CaseSensitiveID/": "/nutrition/food/CaseSensitiveID",
  };
  for (const [link, expected] of Object.entries(routes)) {
    assert.equal(resolvePath(link), expected);
    assert.equal(resolvePath(expected), expected);
  }
});

test("unknown activity and tab names never open a different record or default tab", () => {
  for (const link of ["/workouts/gym/wrong", "/workouts/nope", "/workouts/session",
    "/workouts/swimming/discover", "/insights/nope", "/insights/nutrition/wrong",
    "/log/baseball", "/activities/unknown/123", "/profile/other", "invalid", "/workouts//scheduled",
    "/activities/run/bad%2Fid", "/workouts/session/invalid%"]) {
    assert.equal(resolvePath(link), null, link);
  }
});

test("return links keep filters and fragments and reject external destinations", () => {
  const path = pathOf({ pathname: "/workouts/gym/programs", search: "?program=A%20B", hash: "#sessions" });
  assert.equal(safeReturnPath(path), "/workouts/gym/programs?program=A%20B#sessions");
  for (const value of [null, 42, "", "https://example.org", "//example.org", "/\\example.org", "/\t/example.org", "/a/..//example.org"]) {
    assert.equal(safeReturnPath(value, "/"), "/");
  }
});

test("Back pops in-app entries but never takes a direct visit off-site", () => {
  const calls = [];
  const navigate = (...args) => calls.push(args);
  globalThis.window = { history: { state: { idx: 0 } } };
  try {
    returnFrom(navigate, undefined, "/workouts");
    returnFrom(navigate, "/log", "/");
    window.history.state.idx = 2;
    returnFrom(navigate, "/workouts?sort=title", "/");
    returnFrom(navigate, "//example.org", "/activities");
    assert.deepEqual(calls, [
      ["/workouts", { replace: true }], ["/log", { replace: true }],
      [-1], ["/activities", { replace: true }],
    ]);
  } finally {
    delete globalThis.window;
  }
});
