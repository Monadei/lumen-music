export interface Config {
  host: string;
  port: number;
  connectorsUrl: string;
  corsOrigin: string;
  connectorsTimeoutMs: number;
  logLevel: string;
}

function numberEnv(key: string, fallback: number, min: number, max: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) return fallback;
  return Math.round(value);
}

export function loadConfig(): Config {
  const connectorsUrl = (process.env.CONNECTORS_URL ?? "http://127.0.0.1:8080").replace(/\/+$/, "");
  return {
    host: process.env.HOST ?? "0.0.0.0",
    port: numberEnv("PORT", 8081, 1, 65535),
    connectorsUrl,
    corsOrigin: process.env.CORS_ORIGIN ?? "*",
    connectorsTimeoutMs: numberEnv("CONNECTORS_TIMEOUT_MS", 6000, 500, 30000),
    logLevel: process.env.LOG_LEVEL ?? "info",
  };
}
