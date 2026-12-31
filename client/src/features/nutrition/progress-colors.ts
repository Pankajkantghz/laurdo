export const progressRanges = [
  { key: "red", label: "Below 20%", color: "#E85D5D" },
  { key: "orange", label: "20% to under 40%", color: "#FF9838" },
  { key: "yellow", label: "40% to under 60%", color: "#FFD043" },
  { key: "lime", label: "60% to under 80%", color: "#A0E35B" },
  { key: "green", label: "80% to under 100%", color: "#4BD37B" },
  { key: "blue", label: "100% to under 120%", color: "#42B6F6" },
  { key: "purple", label: "120% and above", color: "#9C62EE" },
] as const;

export type ProgressRange = typeof progressRanges[number]["key"];

export const progressRange = (percent: number): ProgressRange => {
  const value = [20, 40, 60, 80, 100, 120].find(boundary => Math.abs(percent - boundary) < 1e-9) ?? percent;
  return value < 20 ? "red" : value < 40 ? "orange" : value < 60 ? "yellow"
    : value < 80 ? "lime" : value < 100 ? "green" : value < 120 ? "blue" : "purple";
};

export const progressColor = (percent: number) =>
  progressRanges.find(range => range.key === progressRange(percent))!.color;

// Macro bars use four colors, with blue marking a reached or exceeded target.
export const macroProgressColor = (percent: number) =>
  percent < 25 ? "#e85d5d" : percent < 50 ? "#ffd043" : percent < 100 ? "#4bd37b" : "#42b6f6";

// Keep displayed percentages consistent with their color at a boundary.
export const formatProgressPercent = (percent: number) => {
  const rounded = Number(percent.toFixed(2));
  if (progressRange(percent) !== progressRange(rounded)) {
    const boundary = [20, 40, 60, 80, 100, 120].find(value => percent < value && rounded >= value);
    if (boundary !== undefined) return `<${boundary}`;
  }
  return rounded.toLocaleString(undefined, { maximumFractionDigits: 2 });
};
