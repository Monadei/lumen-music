import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const app = buildApp({ config });

const stop = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "shutdown requested");
  await app.close();
  process.exit(0);
};

process.on("SIGINT", () => void stop("SIGINT"));
process.on("SIGTERM", () => void stop("SIGTERM"));

try {
  await app.listen({ host: config.host, port: config.port });
  app.log.info({ connectors: config.connectorsUrl }, "bff listening");
} catch (error) {
  app.log.error({ err: error }, "failed to start");
  process.exit(1);
}
