import { describe, expect, it, vi } from "vitest";
import { ExerciseSearchIndex } from "../src/features/exercises/exercise-search-index";

const press = {
  id: "shared-press",
  name: "Dumbbell Bench Press",
  aliases: ["Flat Dumbbell Press"],
  description: null,
  keywords: ["Pectorals", "Dumbbell"],
};

describe("Elasticsearch exercise catalog", () => {
  it("creates the catalog and reindexes shared records by stable ID", async () => {
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ error: { type: "resource_already_exists_exception" } }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ errors: false }));
    const index = new ExerciseSearchIndex("https://elastic.example/base/", "laurdo-test", "test-key", transport);
    await index.indexCatalog([press]);

    const [url, options] = transport.mock.calls[1];
    expect(String(url)).toBe("https://elastic.example/base/laurdo-test/_bulk?refresh=true");
    expect(options?.headers).toMatchObject({ authorization: "ApiKey test-key", "content-type": "application/x-ndjson" });
    const lines = String(options?.body).split("\n");
    expect(JSON.parse(lines[0])).toEqual({ index: { _id: press.id } });
    expect(JSON.parse(lines[1])).toMatchObject({ name: press.name, keywords: press.keywords });
    expect(lines[2]).toBe("");
  });

  it("passes misspellings as text and preserves hit order", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValueOnce(
      Response.json({ hits: { hits: [{ _id: "b" }, { _id: "a" }, { _id: "b" }] } }),
    );
    const index = new ExerciseSearchIndex("http://127.0.0.1:9200", "laurdo-test", undefined, transport);
    expect(await index.search("dumbbllx bnech")).toEqual(["b", "a"]);
    const [, options] = transport.mock.calls[0];
    expect(JSON.parse(String(options?.body)).query.bool.should).toContainEqual({
      match: { terms: { query: "dumbbllx bnech", operator: "and", fuzziness: "AUTO:4,7", fuzzy_transpositions: true, max_expansions: 30 } },
    });
  });

  it("reports partial bulk and search failures", async () => {
    const transport = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ errors: true }))
      .mockResolvedValueOnce(Response.json({ timed_out: true, hits: { hits: [] } }));
    const index = new ExerciseSearchIndex("http://localhost:9200", "laurdo-test", undefined, transport);
    await expect(index.upsert([press])).rejects.toThrow("Indexing exercises");
    await expect(index.search("press")).rejects.toThrow("Elasticsearch exercise search failed");
  });
});
