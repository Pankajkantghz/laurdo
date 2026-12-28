import { describe, expect, it } from "vitest";
import { formatProgressPercent, progressColor, progressRange } from "../../client/src/features/nutrition/progress-colors";

describe("macro progress colors", () => {
  it.each([
    [0, "#E85D5D"], [19.99, "#E85D5D"], [20, "#FF9838"], [39.99, "#FF9838"],
    [40, "#FFD043"], [59.99, "#FFD043"], [60, "#A0E35B"], [79.99, "#A0E35B"],
    [80, "#4BD37B"], [99.99, "#4BD37B"], [100, "#42B6F6"], [119.99, "#42B6F6"],
    [120, "#9C62EE"], [200, "#9C62EE"],
  ])("assigns the fixed color at %s%%", (percent, color) => {
    expect(progressColor(percent)).toBe(color);
  });
  it("handles floating point boundaries and display rounding", () => {
    expect(progressRange(120 / 100 * 100)).toBe("purple");
    expect(formatProgressPercent(19.999)).toBe("<20");
    expect(formatProgressPercent(119.999)).toBe("<120");
  });
});
