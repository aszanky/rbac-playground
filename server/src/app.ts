import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import type { AppConfig } from "./config.js";
import type { Db } from "./db/index.js";
import { ApiError, errorBody } from "./errors.js";
import { logger } from "./logger.js";
import { loadAuth, mutationGuard } from "./middleware.js";
import { authRouter } from "./auth/routes.js";
import type { OidcProvider } from "./auth/oidc-types.js";
import { adminRouter } from "./routes/admin.js";
import { projectsRouter } from "./routes/projects.js";

export interface AppOptions {
  db: Db;
  config: AppConfig;
  oidc: OidcProvider;
  staticDir?: string;
}

const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) {
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json(errorBody(err));
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json(errorBody(ApiError.validation("Malformed JSON body")));
    return;
  }
  logger.error("Unhandled request error", {
    error: err,
    method: req.method,
    path: req.path,
  });
  res
    .status(500)
    .json(errorBody(new ApiError(500, "INTERNAL", "Internal server error")));
};

export function createApp(options: AppOptions) {
  const { db, config, oidc, staticDir } = options;
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));

  app.get("/healthz", (_req, res) => {
    try {
      db.prepare("SELECT 1").get();
      res.json({ status: "ok" });
    } catch (error) {
      logger.error("Health check failed", { error });
      res.status(503).json({ status: "error" });
    }
  });

  app.use("/api", mutationGuard(config));
  app.use("/api", loadAuth(db, config));
  app.use("/api/auth", authRouter(db, config, oidc));
  app.use("/api/admin", adminRouter(db));
  app.use("/api", projectsRouter(db));
  app.use("/api", (_req, res) => {
    res.status(404).json(errorBody(ApiError.notFound("API endpoint not found")));
  });

  if (staticDir && existsSync(join(staticDir, "index.html"))) {
    app.use(express.static(staticDir, { index: false }));
    app.use((req, res, next) => {
      if (
        (req.method !== "GET" && req.method !== "HEAD") ||
        req.path.startsWith("/api") ||
        extname(req.path)
      ) {
        next();
        return;
      }
      res.sendFile(join(staticDir, "index.html"));
    });
  }

  app.use((_req, res) => {
    res.status(404).json(errorBody(ApiError.notFound()));
  });
  app.use(errorHandler);

  return app;
}
