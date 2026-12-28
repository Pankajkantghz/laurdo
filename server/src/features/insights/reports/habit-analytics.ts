import {
  addDaysToDateKey,
  dateKeyToUtcDate,
  getDateKeyRange,
  utcDateKey,
} from "../../../utils/date.js";

type HabitRow = {
  id: string; name: string; createdAt: Date; isActive: boolean;
  frequency: "DAILY" | "WEEKLY"; daysOfWeek: number[];
};
type CompletionRow = {
  habitId: string; date: Date; createdAt: Date;
  habit: { id: string; name: string };
};

const isScheduled = (habit: HabitRow, date: string): boolean =>
  habit.frequency === "DAILY" || habit.daysOfWeek.includes(dateKeyToUtcDate(date).getUTCDay());

const streakMetrics = (days: string[], asOfDate: string) => {
  const activeDays = [...new Set(days)].sort();
  const activeSet = new Set(activeDays);
  let longestStreak = 0;
  let streak = 0;
  let previous: string | undefined;
  for (const day of activeDays) {
    streak = previous && addDaysToDateKey(previous, 1) === day ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    previous = day;
  }
  let anchor = activeSet.has(asOfDate) ? asOfDate : addDaysToDateKey(asOfDate, -1);
  let currentStreak = 0;
  while (activeSet.has(anchor)) {
    currentStreak += 1;
    anchor = addDaysToDateKey(anchor, -1);
  }
  return { activeDays, longestStreak, currentStreak };
};

const mondayOf = (date: string): string => {
  const weekday = dateKeyToUtcDate(date).getUTCDay();
  return addDaysToDateKey(date, -(weekday === 0 ? 6 : weekday - 1));
};

export const buildHabitAnalytics = (
  habits: HabitRow[],
  completions: CompletionRow[],
  selectedDate: string,
  heatmapStart: string,
  historyStart: string,
) => {
  const activeHabits = habits.filter((habit) => habit.isActive);
  const activeHabitIds = new Set(activeHabits.map((habit) => habit.id));
  const activeCompletions = completions.filter((completion) =>
    activeHabitIds.has(completion.habitId),
  );
  const completionByHabitDate = new Set(
    completions.map(
      (completion) => `${completion.habitId}:${utcDateKey(completion.date)}`,
    ),
  );

  let scheduledOccurrences = 0;
  for (const habit of activeHabits) {
    const createdDate = utcDateKey(habit.createdAt);
    const start = createdDate > selectedDate ? selectedDate : createdDate;
    for (const date of getDateKeyRange(start, selectedDate)) {
      if (date >= createdDate && isScheduled(habit, date)) scheduledOccurrences += 1;
    }
  }

  const streaks = streakMetrics(
    completions.map((completion) => utcDateKey(completion.date)),
    selectedDate,
  );
  const todayCompletionIds = new Set(
    activeCompletions
      .filter((completion) => utcDateKey(completion.date) === selectedDate)
      .map((completion) => completion.habitId),
  );
  const heatmapCounts = new Map<string, number>();
  for (const completion of completions) {
    const date = utcDateKey(completion.date);
    if (date >= heatmapStart && date <= selectedDate) {
      heatmapCounts.set(date, (heatmapCounts.get(date) ?? 0) + 1);
    }
  }
  const heatmapDays = getDateKeyRange(heatmapStart, selectedDate).map((date) => {
    const completionCount = heatmapCounts.get(date) ?? 0;
    return {
      date,
      completionCount,
      intensity:
        completionCount === 0
          ? 0
          : completionCount === 1
            ? 1
            : completionCount <= 3
              ? 2
              : completionCount <= 5
                ? 3
                : 4,
    };
  });

  const firstHabitDate = utcDateKey(activeHabits[0]?.createdAt ?? dateKeyToUtcDate(selectedDate));
  const dailyStatusStart = historyStart > firstHabitDate ? historyStart : firstHabitDate;
  const dailyStatus = getDateKeyRange(dailyStatusStart, selectedDate).flatMap((date) =>
    activeHabits.filter((habit) => utcDateKey(habit.createdAt) <= date).map((habit) => ({
      date,
      habitId: habit.id,
      name: habit.name,
      scheduled: isScheduled(habit, date),
      completed: completionByHabitDate.has(`${habit.id}:${date}`),
    })),
  );

  const periodStats = (period: "week" | "month") => {
    const periods = new Map<string, { completions: number; scheduled: number }>();
    const from = addDaysToDateKey(selectedDate, period === "week" ? -83 : -364);
    for (const date of getDateKeyRange(from, selectedDate)) {
      const periodStart = period === "week" ? mondayOf(date) : date.slice(0, 7);
      const stats = periods.get(periodStart) ?? { completions: 0, scheduled: 0 };
      for (const habit of activeHabits) {
        if (utcDateKey(habit.createdAt) <= date && isScheduled(habit, date)) {
          stats.scheduled += 1;
          if (completionByHabitDate.has(`${habit.id}:${date}`)) stats.completions += 1;
        }
      }
      periods.set(periodStart, stats);
    }
    return [...periods.entries()].map(([periodStart, stats]) => ({
      periodStart,
      ...stats,
      completionRate: stats.scheduled ? (stats.completions / stats.scheduled) * 100 : 0,
    }));
  };

  const activeHeatmapDays = heatmapDays.filter((day) => day.completionCount > 0);
  const heatmapStreaks = streakMetrics(activeHeatmapDays.map((day) => day.date), selectedDate);
  return {
    habitSummary: {
      totalHabits: activeHabits.length,
      completedToday: todayCompletionIds.size,
      activeDays: streaks.activeDays.length,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      totalCompletions: completions.length,
      completionRate: scheduledOccurrences
        ? (activeCompletions.length / scheduledOccurrences) * 100
        : 0,
    },
    habitHeatmap: {
      from: heatmapStart,
      to: selectedDate,
      totalActiveDays: activeHeatmapDays.length,
      longestStreak: heatmapStreaks.longestStreak,
      days: heatmapDays,
      selectedDateHabits: completions
        .filter((completion) => utcDateKey(completion.date) === selectedDate)
        .map((completion) => ({ id: completion.habit.id, name: completion.habit.name })),
    },
    habitHistory: {
      entries: completions.map((completion) => ({
        habitId: completion.habit.id,
        habitName: completion.habit.name,
        date: utcDateKey(completion.date),
        createdAt: completion.createdAt,
      })),
      dailyStatus,
      weeklyStats: periodStats("week"),
      monthlyStats: periodStats("month"),
    },
  };
};
