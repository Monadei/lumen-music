import { UpstreamError, type SearchResponse } from "./types.js";

export class ConnectorsClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(baseUrl: string, timeoutMs: number) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.timeoutMs = timeoutMs;
  }

  async search(query: string, limit: number, requestId: string): Promise<SearchResponse> {
    const url = new URL(`${this.baseUrl}/v1/search`);
    url.searchParams.set("q", query);
    url.searchParams.set("limit", String(limit));
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json", "X-Request-Id": requestId },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
      throw new UpstreamError(
        timeout ? "connectors request timed out" : "connectors is unreachable",
        504,
        timeout ? "connectors_timeout" : "connectors_unreachable",
      );
    }
    if (!response.ok) {
      throw new UpstreamError(`connectors returned ${response.status}`, 502, "connectors_bad_status");
    }
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw new UpstreamError("connectors returned invalid JSON", 502, "connectors_invalid_json");
    }
    if (!isSearchResponse(payload)) {
      throw new UpstreamError("connectors response has unexpected shape", 502, "connectors_invalid_shape");
    }
    return payload;
  }

  async ready(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/readyz`, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(1200),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

function isSearchResponse(value: unknown): value is SearchResponse {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SearchResponse>;
  return (
    typeof candidate.query === "string" &&
    typeof candidate.count === "number" &&
    Array.isArray(candidate.results) &&
    Boolean(candidate.sources) &&
    typeof candidate.sources === "object"
  );
}
