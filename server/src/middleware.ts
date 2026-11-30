import type { RequestHandler } from "express";
import type { AppConfig } from "./config.js";
import { parseCookies } from "./cookies.js";
import type { Db } from "./db/index.js";
import { ApiError } from "./errors.js";
import { getAuthorization } from "./rbac/authorization.js";
import { findUserById } from "./rbac/users.js";
import type { AuthorizationSummary, UserRecord } from "./rbac/types.js";
import { SESSION_COOKIE, findSession } from "./sessions.js";

export interface AuthContext extends AuthorizationSummary {
  sessionId: string;
  user: UserRecord;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function loadAuth(db: Db, config: AppConfig): RequestHandler {
  return (req, _res, next) => {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (!token) {
      next();
      return;
    }

    const session = findSession(db, token, config.sessionTtlHours);
    if (!session) {
      next();
      return;
    }

    const user = findUserById(db, session.userId);
    if (!user) {
      next();
      return;
    }

    req.auth = {
      sessionId: token,
      user,
      ...getAuthorization(db, session.userId),
    };
    next();
  };
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.auth) {
    throw ApiError.unauthenticated();
  }
  next();
};

export function requirePermission(permission: string): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      throw ApiError.unauthenticated();
    }
    if (!req.auth.isAdmin && !req.auth.permissions.includes(permission)) {
      throw ApiError.forbidden(`Missing permission: ${permission}`);
    }
    next();
  };
}

export function mutationGuard(config: AppConfig): RequestHandler {
  return (req, _res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      next();
      return;
    }

    const origin = req.get("origin");
    if (origin && origin !== config.appOrigin) {
      throw ApiError.forbidden("Cross-origin request rejected");
    }

    const contentLength = Number(req.get("content-length") ?? "0");
    if (contentLength > 0 && !req.is("application/json")) {
      throw ApiError.validation("Request body must be JSON");
    }

    next();
  };
}
