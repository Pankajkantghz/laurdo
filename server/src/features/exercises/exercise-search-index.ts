export type SharedExerciseSearchDocument = {
  id: string;
  name: string;
  displayName?: string;
  aliases?: string[];
  description: string | null;
  keywords: string[];
};

const searchFields = ["name^5", "displayName^5", "aliases^4"];
const fuzziness = "AUTO:4,7";

export function buildExerciseSearchRequest(query: string) {
  return {
    size: 150,
    _source: false,
    track_total_hits: false,
    query: {
      bool: {
        minimum_should_match: 1,
        should: [
          { multi_match: { query, type: "phrase", fields: searchFields, boost: 5 } },
          { multi_match: { query, fields: searchFields, operator: "and", fuzziness, fuzzy_transpositions: true, max_expansions: 30 } },
          { match_bool_prefix: { terms: { query, operator: "and", fuzziness } } },
          { match: { terms: { query, operator: "and", fuzziness, fuzzy_transpositions: true, max_expansions: 30 } } },
        ],
      },
    },
  };
}

const analyzedText = { type: "text", analyzer: "exercise_text", copy_to: "terms" };
const indexDefinition = {
  settings: {
    number_of_shards: 1,
    number_of_replicas: 0,
    analysis: {
      analyzer: {
        exercise_text: { tokenizer: "standard", filter: ["lowercase", "asciifolding"] },
      },
    },
  },
  mappings: {
    dynamic: "strict",
    properties: {
      name: analyzedText,
      displayName: analyzedText,
      aliases: analyzedText,
      description: analyzedText,
      keywords: analyzedText,
      terms: { type: "text", analyzer: "exercise_text" },
    },
  },
};

export class ExerciseSearchIndex {
  private readonly baseUrl: URL;
  private readonly indexPath: string;

  constructor(
    url: string,
    indexName: string,
    private readonly apiKey?: string,
    private readonly transport: typeof fetch = fetch,
  ) {
    this.baseUrl = new URL(url);
    const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(this.baseUrl.hostname);
    if ((this.baseUrl.protocol !== "https:" && !(isLocal && this.baseUrl.protocol === "http:"))
      || this.baseUrl.username || this.baseUrl.password || this.baseUrl.search || this.baseUrl.hash) {
      throw new Error("Use an HTTPS Elasticsearch URL without credentials, or loopback HTTP for development.");
    }
    if (!/^[a-z0-9][a-z0-9_-]{0,95}$/.test(indexName)) throw new Error("Invalid Elasticsearch exercise index name.");
    this.baseUrl.pathname = this.baseUrl.pathname.replace(/\/?$/, "/");
    this.indexPath = indexName;
  }

  private async request(path: string, method: string, body: string, timeoutMs: number, contentType = "application/json") {
    const response = await this.transport(new URL(path, this.baseUrl), {
      method,
      body,
      headers: {
        "content-type": contentType,
        ...(this.apiKey ? { authorization: `ApiKey ${this.apiKey}` } : {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    return { ok: response.ok, status: response.status, data: await response.json() };
  }

  async indexCatalog(documents: SharedExerciseSearchDocument[]) {
    const index = await this.request(this.indexPath, "PUT", JSON.stringify(indexDefinition), 10_000);
    if (!index.ok && index.data?.error?.type !== "resource_already_exists_exception") {
      throw new Error(`Creating the Elasticsearch index failed (${index.status}).`);
    }
    for (let offset = 0; offset < documents.length; offset += 250) {
      await this.upsert(documents.slice(offset, offset + 250));
    }
  }

  async upsert(documents: SharedExerciseSearchDocument[]) {
    if (!documents.length) return;
    const body = documents.map(({ id, ...document }) =>
      JSON.stringify({ index: { _id: id } }) + "\n" + JSON.stringify(document) + "\n"
    ).join("");
    const response = await this.request(`${this.indexPath}/_bulk?refresh=true`, "POST", body, 10_000, "application/x-ndjson");
    if (!response.ok || response.data?.errors !== false) {
      throw new Error(`Indexing exercises in Elasticsearch failed (${response.status}).`);
    }
  }

  async search(query: string): Promise<string[]> {
    const response = await this.request(`${this.indexPath}/_search?allow_partial_search_results=false`, "POST",
      JSON.stringify(buildExerciseSearchRequest(query)), 1_200);
    if (!response.ok || response.data?.timed_out || !Array.isArray(response.data?.hits?.hits)) {
      throw new Error(`Elasticsearch exercise search failed (${response.status}).`);
    }
    const hits: { _id?: string }[] = response.data.hits.hits;
    return [...new Set(hits.flatMap(hit => typeof hit._id === "string" ? [hit._id] : []))];
  }
}
