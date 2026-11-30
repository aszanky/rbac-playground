import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { createOidcProvider } from "./auth/oidc.js";
import { ConfigError, loadConfig, type AppConfig } from "./config.js";
import { openDatabase } from "./db/index.js";
import { migrate } from "./db/migrate.js";
import { seedCatalog } from "./db/seed.js";
import { logger } from "./logger.js";
import { purgeExpiredSessions } from "./sessions.js";

for (const envFile of [resolve(process.cwd(), ".env"), resolve(process.cwd(), "..", ".env")]) {
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
    break;
  }
}

let config: AppConfig;
try {
  config = loadConfig();
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : "Failed to load configuration");
  process.exit(1);
}

const db = openDatabase(config.databasePath);
migrate(db);
seedCatalog(db);
purgeExpiredSessions(db);

const cleanup = setInterval(() => purgeExpiredSessions(db), 60 * 60 * 1000);
cleanup.unref();

const here = dirname(fileURLToPath(import.meta.url));
const staticDir = resolve(here, "../../web/dist");
const app = createApp({
  db,
  config,
  oidc: createOidcProvider(config),
  staticDir,
});

const server = app.listen(config.port, () => {
  logger.info("Server started", { port: config.port, appBaseUrl: config.appBaseUrl });
});

function shutdown() {
  server.close(() => {
    clearInterval(cleanup);
    db.close();
    process.exit(0);
  });
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
