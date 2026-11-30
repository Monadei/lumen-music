import { collectDefaultMetrics, Counter, Histogram, Registry } from "prom-client";

export interface Metrics {
  registry: Registry;
  observeHttp(route: string, method: string, status: number, seconds: number): void;
  observeUpstream(seconds: number, outcome: "ok" | "error"): void;
  upstreamError(code: string): void;
}

export function createMetrics(): Metrics {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry, prefix: "lumen_bff_" });

  const httpRequests = new Counter({
    name: "lumen_bff_http_requests_total",
    help: "HTTP requests by route, method and status.",
    labelNames: ["route", "method", "status"] as const,
    registers: [registry],
  });
  const httpDuration = new Histogram({
    name: "lumen_bff_http_request_duration_seconds",
    help: "HTTP request latency.",
    labelNames: ["route"] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [registry],
  });
  const upstreamDuration = new Histogram({
    name: "lumen_bff_upstream_duration_seconds",
    help: "Connectors request latency.",
    labelNames: ["outcome"] as const,
    buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [registry],
  });
  const upstreamErrors = new Counter({
    name: "lumen_bff_upstream_errors_total",
    help: "Connectors errors by machine-readable code.",
    labelNames: ["code"] as const,
    registers: [registry],
  });

  return {
    registry,
    observeHttp(route, method, status, seconds) {
      httpRequests.inc({ route, method, status: String(status) });
      httpDuration.observe({ route }, seconds);
    },
    observeUpstream(seconds, outcome) {
      upstreamDuration.observe({ outcome }, seconds);
    },
    upstreamError(code) {
      upstreamErrors.inc({ code });
    },
  };
}
