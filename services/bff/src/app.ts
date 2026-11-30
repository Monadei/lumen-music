import { randomUUID } from "node:crypto";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";

import { ConnectorsClient } from "./clients/connectors.js";
import { UpstreamError } from "./clients/types.js";
import type { Config } from "./config.js";
import { createMetrics } from "./metrics.js";

interface BuildOptions {
  config: Config;
  connectors?: ConnectorsClient;
  logger?: boolean;
}

interface SearchQuery {
  q: string;
  limit?: number;
}

const searchSchema = {
  querystring: {
    type: "object",
    additionalProperties: false,
    required: ["q"],
    properties: {
      q: { type: "string", minLength: 1, maxLength: 200 },
      limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
    },
  },
} as const;

export function buildApp(options: BuildOptions): FastifyInstance {
  const { config } = options;
  const app = Fastify({
    logger: options.logger === false ? false : { level: config.logLevel },
    genReqId: (request) => {
      const header = request.headers["x-request-id"];
      return typeof header === "string" && header.length > 0 ? header : randomUUID();
    },
    disableRequestLogging: true,
  });

  const connectors = options.connectors ?? new ConnectorsClient(config.connectorsUrl, config.connectorsTimeoutMs);
  const metrics = createMetrics();

  app.addHook("onRequest", async (request, reply) => {
    reply.header("X-Request-Id", request.id);
    if (config.corsOrigin) {
      reply.header("Access-Control-Allow-Origin", config.corsOrigin);
      reply.header("Vary", "Origin");
      reply.header("Access-Control-Allow-Methods", "GET, OPTIONS");
      reply.header("Access-Control-Allow-Headers", "Content-Type, X-Request-Id");
    }
    if (request.method === "OPTIONS") {
      reply.code(204).send();
    }
  });

  app.addHook("onResponse", async (request, reply) => {
    const route = normalizeRoute(request.routeOptions?.url ?? request.url);
    metrics.observeHttp(route, request.method, reply.statusCode, reply.elapsedTime / 1000);
    request.log.info(
      {
        method: request.method,
        route,
        status: reply.statusCode,
        duration_ms: Math.round(reply.elapsedTime),
        request_id: request.id,
      },
      "http",
    );
  });

  app.get("/healthz", async () => ({ status: "ok" }));
  app.get("/readyz", async (_request, reply) => {
    const ready = await connectors.ready();
    if (!ready) {
      reply.code(503);
      return { status: "not_ready", dependency: "connectors" };
    }
    return { status: "ready", dependency: "connectors" };
  });

  app.get("/metrics", async (_request, reply) => {
    reply.type(metrics.registry.contentType);
    return metrics.registry.metrics();
  });

  app.options("/v1/search", async (_request, reply) => reply.code(204).send());

  app.get<{ Querystring: SearchQuery }>("/v1/search", { schema: searchSchema }, async (request, reply) => {
    const query = request.query.q.trim();
    const limit = request.query.limit ?? 20;
    const started = performance.now();
    try {
      const result = await connectors.search(query, limit, request.id);
      metrics.observeUpstream((performance.now() - started) / 1000, "ok");
      return result;
    } catch (error) {
      metrics.observeUpstream((performance.now() - started) / 1000, "error");
      const upstream = error instanceof UpstreamError ? error : new UpstreamError("connectors failed", 502, "connectors_error");
      metrics.upstreamError(upstream.code);
      request.log.warn({ err: error, code: upstream.code }, "search upstream failed");
      reply.code(upstream.statusCode);
      return {
        error: upstream.statusCode === 504 ? "search timed out" : "search is temporarily unavailable",
        code: upstream.code,
        request_id: request.id,
      };
    }
  });

  app.setErrorHandler((error: Error & { validation?: unknown; statusCode?: number }, request: FastifyRequest, reply: FastifyReply) => {
    if (error.validation) {
      reply.code(400);
      return { error: "invalid request", code: "validation_error", request_id: request.id };
    }
    request.log.error({ err: error }, "unhandled request error");
    reply.code(error.statusCode && error.statusCode < 500 ? error.statusCode : 500);
    return { error: "internal server error", code: "internal_error", request_id: request.id };
  });

  return app;
}

function normalizeRoute(url: string): string {
  const path = url.split("?")[0] ?? "other";
  switch (path) {
    case "/healthz":
    case "/readyz":
    case "/metrics":
    case "/v1/search":
      return path;
    default:
      return "other";
  }
}
