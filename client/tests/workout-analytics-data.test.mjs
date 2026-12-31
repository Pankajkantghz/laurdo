import test from "node:test";
import assert from "node:assert/strict";
import { periodData, quarterlyChartData, rangeFrom, recentWorkoutDays, shiftCalendarDay, shiftMonth, weekOf, workoutCsv, workoutWeekStreak } from "../src/features/insights/workout-analytics-data.ts";

const row = (date, sets = 2) => ({ id: date, date, sets, reps: 10, volume: 100, durationSeconds: null });
test("date ranges include the selected day and exclude future sessions", () => {
  const history = [row("2026-12-01"), row("2026-12-05"), row("2026-12-31"), row("2027-01-01")];
  const result = periodData(history, "2026-12-31", "4W");
  assert.equal(result.from, "2026-12-04");
  assert.equal(result.totals.workouts, 2);
  assert.equal(result.previous.workouts, 1);
  assert.equal(result.buckets.reduce((sum, b) => sum + b.totals.sets, 0), 4);
  assert.equal(rangeFrom("2026-12-31", "ALL", history), "2026-12-01");
});
test("calendar helpers handle year boundaries and weekly streaks", () => {
  assert.equal(shiftMonth("2027-01-31", -1), "2026-12-01");
  assert.equal(weekOf("2027-01-01"), "2026-12-28");
  assert.equal(workoutWeekStreak([row("2026-12-30"), row("2026-12-22")], "2027-01-05"), 2);
});
test("weekly and monthly ranges aggregate only selected dates", () => {
  const history = [row("2026-12-01"), row("2026-12-25"), row("2026-12-26"), row("2026-12-31"), row("2027-01-01")];
  const week = periodData(history, "2026-12-31", "1W");
  assert.equal(week.from, "2026-12-25");
  assert.equal(week.buckets.length, 7);
  assert.equal(week.totals.workouts, 3);
  const month = periodData(history, "2026-12-31", "1M");
  assert.equal(month.from, "2026-12-01");
  assert.equal(month.buckets.reduce((sum, bucket) => sum + bucket.totals.workouts, 0), 4);
  assert.equal(shiftCalendarDay("2027-03-31", -1), "2027-02-28");
  assert.equal(shiftCalendarDay("2028-03-31", -1), "2028-02-29");
});
test("recent workout grid counts distinct training days across year boundaries", () => {
  const days = recentWorkoutDays([row("2026-12-31"), row("2026-12-31"), row("2027-01-01"), row("2027-01-02")], "2027-01-01");
  assert.equal(days.length, 30);
  assert.equal(days[0].date, "2026-12-03");
  assert.equal(days.at(-1).date, "2027-01-01");
  assert.equal(days.filter(day => day.trained).length, 2);
});
test("CSV preserves missing duration and quotes identifiers", () => {
  assert.match(workoutCsv([{ ...row("2026-12-01"), id: 'a"b' }]), /"a""b"/);
  assert.match(workoutCsv([row("2026-12-01")]), /,""$/);
});
test("quarterly ranges start at the calendar quarter boundary", () => {
  assert.equal(rangeFrom("2027-05-18", "3M", []), "2027-04-01");
  assert.equal(rangeFrom("2027-01-01", "3M", []), "2027-01-01");
  assert.equal(rangeFrom("2026-12-31", "3M", []), "2026-10-01");
});
test("quarter comparisons use the same elapsed part of the previous quarter", () => {
  const result = periodData([row("2026-10-01"), row("2026-10-02"), row("2026-12-31"), row("2027-01-02")], "2027-01-01", "3M");
  assert.equal(result.totals.workouts, 0);
  assert.equal(result.previous.workouts, 1);
});
test("quarterly charts include prior quarters when the current quarter is empty", () => {
  const data = quarterlyChartData([
    { ...row("2026-01-01"), durationSeconds: 60 },
    { ...row("2026-10-05"), durationSeconds: 120 },
    { ...row("2026-12-31"), durationSeconds: 0 },
    { ...row("2027-01-02"), durationSeconds: 600 },
  ], "2027-01-01");
  assert.deepEqual(data.buckets.map(bucket => bucket.date), ["2026-04-01", "2026-07-01", "2026-10-01", "2027-01-01"]);
  assert.equal(data.totals.workouts, 2);
  assert.equal(data.totals.timed, 1);
  assert.equal(data.buckets[2].totals.seconds, 120);
  assert.equal(data.buckets[3].totals.workouts, 0);
});
