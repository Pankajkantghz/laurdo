export const chartRanges = ["1W", "1M", "1Y", "5Y", "ALL"] as const;
export const rangeStart = (until: string, range: string): string => {
  const date = new Date(`${until.slice(0, 10)}T00:00:00Z`);
  if (range === "1W") date.setUTCDate(date.getUTCDate() - 6);
  else if (range !== "ALL") {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - (range === "1M" ? 1 : range === "1Y" ? 12 : 60));
    const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, lastDay));
  }
  return date.toISOString().slice(0, 10);
};
