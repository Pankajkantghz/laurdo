type RunRow = {
  source?: "RUN" | "WORKOUT";
  trackingId?: string | null;
  activityVariant?: string | null;
  maxSpeedKmh?: number | null;
  elevationM?: number | null;
  id: string; distanceKm: { toNumber: () => number }; durationSeconds: number;
  caloriesBurned: number | null; ranAt: Date;
};

export const buildRunningAnalytics = (runs: RunRow[]) => {
  const totalDistanceKm = runs.reduce((sum, run) => sum + run.distanceKm.toNumber(), 0);
  const totalDurationSeconds = runs.reduce((sum, run) => sum + run.durationSeconds, 0);
  const totalCaloriesBurned = runs.reduce((sum, run) => sum + (run.caloriesBurned ?? 0), 0);
  return {
    runsCount: runs.length,
    totalDistanceKm,
    totalDurationSeconds,
    totalCaloriesBurned,
    averagePaceSecPerKm: totalDistanceKm ? totalDurationSeconds / totalDistanceKm : null,
    entries: runs.map((run) => ({
      id: run.id,
      source: run.source ?? "RUN",
      hasRoute: Boolean(run.trackingId),
      distanceKm: run.distanceKm.toNumber(),
      durationSeconds: run.durationSeconds,
      caloriesBurned: run.caloriesBurned,
      activityVariant: run.activityVariant,
      maxSpeedKmh: run.maxSpeedKmh,
      elevationM: run.elevationM,
      paceSecPerKm: run.distanceKm.toNumber()
        ? run.durationSeconds / run.distanceKm.toNumber()
        : null,
      ranAt: run.ranAt,
    })),
  };
};
