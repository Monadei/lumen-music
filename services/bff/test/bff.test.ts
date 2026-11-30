import { createServer, type Server } from "node:http";
import { type AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildApp } from "../src/app.js";
import type { Config } from "../src/config.js";

let upstream: Server;
let baseUrl = "";
let upstreamStatus = 200;
let lastSearchUrl = "";

function config(): Config {
  return {
    host: "127.0.0.1",
    port: 0,
    connectorsUrl: baseUrl,
    corsOrigin: "*",
    connectorsTimeoutMs: 2000,
    logLevel: "silent",
  };
}

before(async () => {
  upstream = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    response.setHeader("Content-Type", "application/json");
    if (url.pathname === "/readyz") {
      response.statusCode = 200;
      response.end(JSON.stringify({ status: "ready" }));
      return;
    }
    if (url.pathname === "/v1/search") {
      lastSearchUrl = url.toString();
      response.statusCode = upstreamStatus;
      if (upstreamStatus !== 200) {
        response.end(JSON.stringify({ error: "boom" }));
        return;
      }
      response.end(
        JSON.stringify({
          query: url.searchParams.get("q"),
          count: 1,
          results: [
            {
              id: "soundcloud:1",
              source: "soundcloud",
              title: "Test Track",
              artist: "Test Artist",
              url: "https://soundcloud.com/test",
              playable: true,
            },
          ],
          sources: { soundcloud: { count: 1, duration_ms: 10 } },
        }),
      );
      return;
    }
    response.statusCode = 404;
    response.end("{}");
  });
  await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => upstream.close((error) => (error ? reject(error) : resolve())));
});

describe("bff", () => {
  it("serves liveness and readiness", async () => {
    const app = buildApp({ config: config(), logger: false });
    await app.ready();
    const health = await app.inject({ method: "GET", url: "/healthz" });
    const ready = await app.inject({ method: "GET", url: "/readyz" });
    assert.equal(health.statusCode, 200);
    assert.equal(ready.statusCode, 200);
    await app.close();
  });

  it("proxies normalized search", async () => {
    const app = buildApp({ config: config(), logger: false });
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/v1/search?q=nujabes&limit=3" });
    assert.equal(response.statusCode, 200);
    const payload = response.json();
    assert.equal(payload.count, 1);
    assert.equal(payload.results[0].title, "Test Track");
    assert.ok(lastSearchUrl.includes("q=nujabes"));
    assert.ok(lastSearchUrl.includes("limit=3"));
    assert.equal(response.headers["access-control-allow-origin"], "*");
    await app.close();
  });

  it("rejects missing query and invalid limit", async () => {
    const app = buildApp({ config: config(), logger: false });
    await app.ready();
    for (const url of ["/v1/search", "/v1/search?q=x&limit=0", "/v1/search?q=x&limit=51"]) {
      const response = await app.inject({ method: "GET", url });
      assert.equal(response.statusCode, 400, url);
    }
    await app.close();
  });

  it("maps an upstream failure to 502", async () => {
    upstreamStatus = 500;
    const app = buildApp({ config: config(), logger: false });
    await app.ready();
    const response = await app.inject({ method: "GET", url: "/v1/search?q=x" });
    assert.equal(response.statusCode, 502);
    assert.equal(response.json().code, "connectors_bad_status");
    await app.close();
    upstreamStatus = 200;
  });

  it("exposes prometheus metrics", async () => {
    const app = buildApp({ config: config(), logger: false });
    await app.ready();
    await app.inject({ method: "GET", url: "/healthz" });
    const response = await app.inject({ method: "GET", url: "/metrics" });
    assert.equal(response.statusCode, 200);
    assert.match(response.body, /lumen_bff_http_requests_total/);
    await app.close();
  });
});
