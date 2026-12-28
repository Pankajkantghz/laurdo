import { describe, expect, it } from "vitest";
import { adultMicroTargets } from "../../client/src/features/nutrition/micronutrient-targets";

describe("micronutrient references", () => {
  it("uses documented adult references without calling limits or custom targets RDAs", () => {
    const male = adultMicroTargets(30, "MALE"), female = adultMicroTargets(30, "FEMALE");
    expect(male.calcium).toEqual({ value: 1000, label: "RDA" });
    expect(male.iron?.value).toBe(19);
    expect(female.iron?.value).toBe(29);
    expect(female.zinc?.value).toBe(13.2);
    expect(male.sodium).toEqual({ value: 2000, label: "Limit" });
    expect(male.potassium).toEqual({ value: 3500, label: "Reference" });
    expect(male.vitaminA).toEqual({ value: 900, label: "US RDA" });
    expect(male.cholesterol).toBeUndefined();
  });
  it("does not assume an adult reference when profile details are missing", () => {
    expect(adultMicroTargets(null, "MALE")).toEqual({});
    expect(adultMicroTargets(18, "MALE")).toEqual({});
    expect(adultMicroTargets(30, null)).toEqual({});
  });
});
