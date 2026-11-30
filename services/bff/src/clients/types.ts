export interface Track {
  id: string;
  source: string;
  title: string;
  artist?: string;
  album?: string;
  duration_ms?: number;
  artwork_url?: string;
  url: string;
  preview_url?: string;
  playable: boolean;
  explicit?: boolean;
  published_at?: string;
}

export interface SourceStatus {
  count: number;
  duration_ms: number;
  error?: string;
}

export interface SearchResponse {
  query: string;
  count: number;
  results: Track[];
  sources: Record<string, SourceStatus>;
}

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "UpstreamError";
  }
}
