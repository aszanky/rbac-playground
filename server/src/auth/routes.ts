import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import type { AppConfig } from "../config.js";
import { parseCookies, serializeCookie, signPayload, verifyPayload } from "../cookies.js";
import type { Db } from "../db/index.js";
import { logger } from "../logger.js";
import { requireAuth } from "../middleware.js";
import { safeReturnTo } from "../redirect.js";
import { createSession, deleteSession, SESSION_COOKIE } from "../sessions.js";
import { provisionUser } from "../rbac/provision.js";
import type { OidcProvider } from "./oidc-types.js";

const TX_COOKIE = "rbac_login_tx";
const TX_TTL_SECONDS = 600;

interface LoginTransaction {
  state: string;
  nonce: string;
  verifier: string;
  returnTo: string;
  exp: number;
}

function sessionCookie(value: string, maxAgeSeconds: number, config: AppConfig): string {
  return serializeCookie(SESSION_COOKIE, value, {
    maxAge: maxAgeSeconds,
    secure: config.isHttps,
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
  });
}

function transactionCookie(value: string, maxAgeSeconds: number, config: AppConfig): string {
  return serializeCookie(TX_COOKIE, value, {
    maxAge: maxAgeSeconds,
    secure: config.isHttps,
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
  });
}

export function authRouter(db: Db, config: AppConfig, oidc: OidcProvider): Router {
  const router = Router();
  const redirectUri = config.appBaseUrl + "/api/auth/callback";

  router.get("/login", async (req, res) => {
    const state = randomBytes(24).toString("base64url");
    const nonce = randomBytes(24).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const transaction: LoginTransaction = {
      state,
      nonce,
      verifier,
      returnTo: safeReturnTo(req.query.returnTo),
      exp: Date.now() + TX_TTL_SECONDS * 1000,
    };

    res.append(
      "Set-Cookie",
      transactionCookie(signPayload(transaction, config.sessionSecret), TX_TTL_SECONDS, config),
    );

    try {
      const url = await oidc.authorizationUrl({
        state,
        nonce,
        codeChallenge: challenge,
        redirectUri,
      });
      res.redirect(url);
    } catch (error) {
      logger.error("Failed to start Casdoor sign-in", { error });
      res.redirect("/login?error=unavailable");
    }
  });

  router.get("/callback", async (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const transaction = verifyPayload<LoginTransaction>(cookies[TX_COOKIE], config.sessionSecret);
    res.append("Set-Cookie", transactionCookie("", 0, config));

    if (!transaction || transaction.exp < Date.now()) {
      res.redirect("/login?error=state");
      return;
    }

    if (typeof req.query.error === "string") {
      res.redirect(req.query.error === "access_denied" ? "/login?error=denied" : "/login?error=provider");
      return;
    }

    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code || state !== transaction.state) {
      res.redirect("/login?error=state");
      return;
    }

    try {
      const identity = await oidc.exchangeCode({
        code,
        codeVerifier: transaction.verifier,
        nonce: transaction.nonce,
        redirectUri,
      });

      if (!identity.email) {
        res.redirect("/login?error=email");
        return;
      }

      const user = provisionUser(
        db,
        {
          sub: identity.sub,
          email: identity.email,
          name: identity.name ?? identity.email,
          avatarUrl: identity.picture,
        },
        config.bootstrapAdminEmails,
      );

      const priorSession = cookies[SESSION_COOKIE];
      if (priorSession) {
        deleteSession(db, priorSession);
      }

      const session = createSession(db, user.id, config.sessionTtlHours);
      res.append(
        "Set-Cookie",
        sessionCookie(session.id, config.sessionTtlHours * 60 * 60, config),
      );
      logger.info("User signed in", { userId: user.id });
      res.redirect(safeReturnTo(transaction.returnTo));
    } catch (error) {
      logger.warn("Casdoor sign-in failed", { error });
      res.redirect("/login?error=provider");
    }
  });

  router.get("/me", requireAuth, (req, res) => {
    const auth = req.auth!;
    res.json({
      user: auth.user,
      roles: auth.roles,
      permissions: auth.permissions,
      isAdmin: auth.isAdmin,
    });
  });

  router.post("/logout", (req, res) => {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) {
      deleteSession(db, token);
    }
    res.append("Set-Cookie", sessionCookie("", 0, config));
    res.status(204).end();
  });

  return router;
}
