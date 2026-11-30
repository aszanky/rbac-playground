import type { Express } from "express";
import request from "supertest";
import type { AppConfig } from "../config.js";
import { loadConfig } from "../config.js";
import { createApp } from "../app.js";
import { openDatabase, type Db } from "../db/index.js";
import { migrate } from "../db/migrate.js";
import { seedCatalog } from "../db/seed.js";
import type {
  OidcAuthorizationInput,
  OidcExchangeInput,
  OidcIdentity,
  OidcProvider,
} from "../auth/oidc-types.js";
import { createSession, SESSION_COOKIE } from "../sessions.js";
import { provisionUser } from "../rbac/provision.js";
import { setUserRoles } from "../rbac/assignments.js";
import { findUserById, type UserRecord } from "../rbac/index.js";

export const BASE_ENV: NodeJS.ProcessEnv = {
  CASDOOR_URL: "https://casdoor.example.com",
  CASDOOR_CLIENT_ID: "test-client",
  CASDOOR_CLIENT_SECRET: "test-client-secret-value",
  APP_BASE_URL: "http://localhost:3000",
  SESSION_SECRET: "test-session-secret-that-is-long-enough",
  BOOTSTRAP_ADMIN_EMAILS: "",
  PORT: "3000",
  DATABASE_PATH: ":memory:",
  SESSION_TTL_HOURS: "168",
};

export class FakeOidc implements OidcProvider {
  identity: OidcIdentity = {
    sub: "casdoor-user-1",
    email: "admin@example.com",
    name: "Admin User",
    picture: "https://example.com/avatar.png",
  };
  failExchange = false;
  lastAuthorization?: OidcAuthorizationInput;
  lastExchange?: OidcExchangeInput;

  async authorizationUrl(input: OidcAuthorizationInput): Promise<string> {
    this.lastAuthorization = input;
    return "https://casdoor.example.com/login?state=" + encodeURIComponent(input.state);
  }

  async exchangeCode(input: OidcExchangeInput): Promise<OidcIdentity> {
    this.lastExchange = input;
    if (this.failExchange) {
      throw new Error("provider unavailable");
    }
    return { ...this.identity };
  }
}

export interface TestContext {
  app: Express;
  db: Db;
  config: AppConfig;
  oidc: FakeOidc;
}

export function createTestContext(
  env: NodeJS.ProcessEnv = {},
  options: { seed?: boolean; staticDir?: string } = {},
): TestContext {
  const config = loadConfig({ ...BASE_ENV, ...env });
  const db = openDatabase(":memory:");
  migrate(db);
  if (options.seed !== false) {
    seedCatalog(db);
  }
  const oidc = new FakeOidc();
  const app = createApp({ db, config, oidc, staticDir: options.staticDir });
  return { app, db, config, oidc };
}

export function roleId(db: Db, name: string): number {
  const row = db.prepare("SELECT id FROM roles WHERE name = ?").get(name) as
    | { id: number }
    | undefined;
  if (!row) {
    throw new Error("Unknown role: " + name);
  }
  return row.id;
}

export function permissionId(db: Db, key: string): number {
  const row = db.prepare("SELECT id FROM permissions WHERE key = ?").get(key) as
    | { id: number }
    | undefined;
  if (!row) {
    throw new Error("Unknown permission: " + key);
  }
  return row.id;
}

export function createUserWithRoles(
  db: Db,
  options: { email: string; name?: string; sub?: string; roles?: string[] },
): UserRecord {
  const user = provisionUser(
    db,
    {
      sub: options.sub ?? "sub-" + options.email,
      email: options.email,
      name: options.name ?? options.email.split("@")[0],
      avatarUrl: null,
    },
    ["never-match@example.com"],
  );
  const ids = (options.roles ?? []).map((name) => roleId(db, name));
  setUserRoles(db, user.id, ids);
  return findUserById(db, user.id)!;
}

export function cookieForUser(db: Db, user: UserRecord, ttlHours = 168): string {
  const session = createSession(db, user.id, ttlHours);
  return SESSION_COOKIE + "=" + session.id;
}

export function setCookies(response: {
  headers: Record<string, string | string[] | undefined>;
}): string[] {
  const raw = response.headers["set-cookie"];
  if (!raw) {
    return [];
  }
  return Array.isArray(raw) ? raw : [raw];
}

export function cookieHeader(response: {
  headers: Record<string, string | string[] | undefined>;
}): string {
  return setCookies(response)
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}

export async function beginLogin(
  context: TestContext,
  returnTo?: string,
): Promise<{ cookie: string; state: string }> {
  const login = await request(context.app)
    .get("/api/auth/login")
    .query(returnTo === undefined ? {} : { returnTo });
  const txCookie = setCookies(login).find((cookie) => cookie.startsWith("rbac_login_tx="));
  if (!txCookie || !context.oidc.lastAuthorization) {
    throw new Error("Login did not start");
  }
  return { cookie: txCookie.split(";")[0], state: context.oidc.lastAuthorization.state };
}
