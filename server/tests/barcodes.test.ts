import { describe, expect, it } from "vitest";
import { barcodeVariants, isFoodBarcode } from "../src/features/nutrition/barcodes.js";
import { findSeedFoodsByBarcodes, searchSimilarSeedFoods } from "../src/features/nutrition/food-catalog.service.js";

describe("food barcodes", () => {
  it("preserves leading zeroes and matches equivalent UPC and GTIN forms", () => {
    expect(barcodeVariants("030000010402")).toEqual(["030000010402", "0030000010402"]);
    expect(barcodeVariants("0030000010402")).toEqual(["0030000010402", "030000010402"]);
    expect(barcodeVariants("00030000010402")).toContain("030000010402");
    expect(findSeedFoodsByBarcodes(barcodeVariants("0030000010402")).some(food => food.brand === "Quaker")).toBe(true);
  });
  it("expands UPC-E when the expanded check digit is valid", () => {
    expect(barcodeVariants("04252614")).toContain("042100005264");
    expect(barcodeVariants("04252615")).not.toContain("042100005265");
  });
  it("rejects malformed input", () => {
    for (const value of ["", "123456789", "abc12345", "123456789012345"]) {
      expect(isFoodBarcode(value)).toBe(false);
      expect(barcodeVariants(value)).toEqual([]);
    }
  });
});

describe("local food typo lookup", () => {
  it("handles missing letters and adjacent swaps", () => {
    expect(searchSimilarSeedFoods("amul mlk", 10).some(food => food.brand === "Amul")).toBe(true);
    expect(searchSimilarSeedFoods("nackpro whey protien", 10).some(food => food.brand === "Nakpro")).toBe(true);
  });
});
