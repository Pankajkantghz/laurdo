export type TrainingStatementRow = {
  date: string; exercise: string; muscle: string; set: number; reps: number | null;
  seconds: number | null; weight: number | null; volume: number | null; bodyweight: boolean;
};
export type TrainingStatement = {
  from: string; to: string; rows: TrainingStatementRow[];
  dayTotals: { date: string; sets: number; volume: number }[];
  summary: { trainingDays: number; totalSets: number; totalVolume: number };
};

// Prevent spreadsheet applications from interpreting user-entered names as formulas.
const csvCell = (value: string | number | null) => {
  let text = value == null ? "" : String(value);
  if (typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
};
export function trainingStatementCsv(statement: TrainingStatement) {
  const lines: (string | number | null)[][] = [
    ["Period", statement.from, statement.to],
    ["SUMMARY"],
    ["Training days", statement.summary.trainingDays],
    ["Total sets", statement.summary.totalSets],
    ["Total volume (kg)", statement.summary.totalVolume],
    [],
    ["DAILY DETAIL"],
    ["Date", "Exercise", "Muscle", "Set", "Reps", "Weight (kg)", "Volume (kg)", "Duration (s)", "Bodyweight"],
    ...statement.rows.map(row => [row.date, row.exercise, row.muscle, row.set, row.reps, row.weight, row.volume, row.seconds, row.bodyweight ? "Yes" : "No"]),
    [],
    ["DAY TOTALS"],
    ["Date", "Sets", "Volume (kg)"],
    ...statement.dayTotals.map(day => [day.date, day.sets, day.volume]),
  ];
  return lines.map(line => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
