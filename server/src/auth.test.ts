import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  beginLogin,
  cookieHeader,
  createTestContext,
  setCookies,
  type TestContext,
} from "./test/helpers.js";

function sessionCookie(response: {
  headers: Record<string, string | string[] | undefined>;
}): string {
  const cookie = setCookies(response).find((value) => value.startsWith("rbac_session="));
  if (!cookie) {
    throw new Error("No session cookie was set");
  }
  return cookie.split(";")[0];
}

async function signIn(context: TestContext, returnTo?: string) {
  const begin = await beginLogin(context, returnTo);
  const callback = await request(context.app)
    .get("/api/auth/callback")
    .query({ code: "auth-code", state: begin.state })
    .set("Cookie", begin.cookie);
  return { callback, session: sessionCookie(callback) };
}

describe("Casdoor sign-in", () => {
  it("redirects to the provider and completes the callback", async () => {
    const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "" });
    const begin = await beginLogin(context, "/projects");
    expect(begin.state).toBeTruthy();
    expect(context.oidc.lastAuthorization?.redirectUri).toBe(
      "http://localhost:3000/api/auth/callback",
    );
    expect(context.oidc.lastAuthorization?.codeChallenge).toMatch(/^[A-Za-z0-9_-]+$/);

    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ code: "auth-code", state: begin.state })
      .set("Cookie", begin.cookie);
    expect(callback.status).toBe(302);
    expect(callback.headers.location).toBe("/projects");
    const header = cookieHeader(callback);
    expect(header).toContain("rbac_session=");
    expect(context.oidc.lastExchange?.code).toBe("auth-code");

    const me = await request(context.app).get("/api/auth/me").set("Cookie", header);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("admin@example.com");
    expect(me.body.isAdmin).toBe(true);
    expect(me.body.permissions).toContain("admin:access");
  });

  it("requires a session for current-user state", async () => {
    const context = createTestContext();
    const response = await request(context.app).get("/api/auth/me");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects an unknown state without creating a session", async () => {
    const context = createTestContext();
    const begin = await beginLogin(context);
    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ code: "auth-code", state: "wrong-state" })
      .set("Cookie", begin.cookie);
    expect(callback.headers.location).toBe("/login?error=state");
    expect(cookieHeader(callback)).not.toContain("rbac_session=");
  });

  it("reports provider failures without leaking details", async () => {
    const context = createTestContext();
    context.oidc.failExchange = true;
    const begin = await beginLogin(context);
    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ code: "auth-code", state: begin.state })
      .set("Cookie", begin.cookie);
    expect(callback.headers.location).toBe("/login?error=provider");
    expect(cookieHeader(callback)).not.toContain("rbac_session=");
  });

  it("denies sign-in when the provider has no email", async () => {
    const context = createTestContext();
    context.oidc.identity.email = undefined;
    const begin = await beginLogin(context);
    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ code: "auth-code", state: begin.state })
      .set("Cookie", begin.cookie);
    expect(callback.headers.location).toBe("/login?error=email");
    const count = context.db.prepare("SELECT COUNT(*) AS count FROM users").get() as {
      count: number;
    };
    expect(count.count).toBe(0);
  });

  it("reports a cancelled provider login", async () => {
    const context = createTestContext();
    const begin = await beginLogin(context);
    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ error: "access_denied", state: begin.state })
      .set("Cookie", begin.cookie);
    expect(callback.headers.location).toBe("/login?error=denied");
  });

  it("ignores external return targets", async () => {
    const context = createTestContext();
    const { callback } = await signIn(context, "https://evil.example/phish");
    expect(callback.headers.location).toBe("/projects");
    const second = await signIn(context, "//evil.example");
    expect(second.callback.headers.location).toBe("/projects");
  });

  it("logs out and invalidates the session", async () => {
    const context = createTestContext();
    const { session } = await signIn(context);
    const logout = await request(context.app)
      .post("/api/auth/logout")
      .set("Cookie", session);
    expect(logout.status).toBe(204);
    const me = await request(context.app).get("/api/auth/me").set("Cookie", session);
    expect(me.status).toBe(401);
  });

  it("rotates the session id on a new login", async () => {
    const context = createTestContext();
    const first = await signIn(context);
    const begin = await beginLogin(context);
    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ code: "another-code", state: begin.state })
      .set("Cookie", begin.cookie + "; " + first.session);
    const secondSession = sessionCookie(callback);
    expect(secondSession).not.toBe(first.session);

    const oldMe = await request(context.app).get("/api/auth/me").set("Cookie", first.session);
    expect(oldMe.status).toBe(401);
    const newMe = await request(context.app).get("/api/auth/me").set("Cookie", secondSession);
    expect(newMe.status).toBe(200);
  });

  it("builds an HTTPS callback and secure cookies behind a proxy", async () => {
    const context = createTestContext({ APP_BASE_URL: "https://rbac.example.com" });
    const begin = await beginLogin(context);
    expect(context.oidc.lastAuthorization?.redirectUri).toBe(
      "https://rbac.example.com/api/auth/callback",
    );
    const loginCookies = await request(context.app).get("/api/auth/login");
    expect(setCookies(loginCookies).join("; ")).toContain("Secure");

    const callback = await request(context.app)
      .get("/api/auth/callback")
      .query({ code: "code", state: begin.state })
      .set("Cookie", begin.cookie);
    const sessionSetCookie = setCookies(callback).find((value) =>
      value.startsWith("rbac_session="),
    );
    expect(sessionSetCookie).toContain("Secure");
  });
});
