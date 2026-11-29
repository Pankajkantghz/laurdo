const DAY_MS = 24 * 60 * 60 * 1000;

export const dateKeyToUtcDate = (dateKey: string): Date =>
  new Date(`${dateKey}T00:00:00.000Z`);

export const utcDateKey = (date: Date): string => date.toISOString().slice(0, 10);

export const addDaysToDateKey = (dateKey: string, days: number): string =>
  utcDateKey(new Date(dateKeyToUtcDate(dateKey).getTime() + days * DAY_MS));

export const getDateKeyRange = (start: string, end: string): string[] => {
  const days: string[] = [];
  for (let date = start; date <= end; date = addDaysToDateKey(date, 1)) {
    days.push(date);
  }
  return days;
};

/** Compute a calendar day in the client's IANA timezone, using server time. */
export const dateKeyInTimeZone = (date: Date, timeZone = "UTC"): string => {
  try {
    if (timeZone.length > 100) return utcDateKey(date);
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(value => value.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch { return utcDateKey(date); }
};
