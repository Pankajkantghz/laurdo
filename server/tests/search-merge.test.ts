import { describe, expect, it } from "vitest";
import { interleaveSearchResults } from "../src/features/nutrition/search-merge.js";

describe("catalog pagination", () => {
  it("keeps results stable as the requested window grows", () => {
    const sources = [["a1", "a2", "a3"], ["b1", "b2", "b3", "b4"], ["c1"]];
    const first = interleaveSearchResults(...sources.map(source => source.slice(0, 2)));
    const all = interleaveSearchResults(...sources);
    expect(first.slice(0, 2)).toEqual(all.slice(0, 2));
    expect(all).toEqual(["a1", "b1", "c1", "a2", "b2", "a3", "b3", "b4"]);
    expect(interleaveSearchResults(...sources.map(source => source.slice(0, 4))).slice(2, 4))
      .toEqual(all.slice(2, 4));
  });
});
