import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import {
  cookieForUser,
  createTestContext,
  createUserWithRoles,
  setCookies,
} from "./test/helpers.js";

const tempDirs: string[] = [];
afterAll(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function staticFixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "rbac-web-"));
  tempDirs.push(dir);
  writeFileSync(join(dir, "index.html"), "<!doctype html><title>SPA</title>");
  return dir;
}

describe("application shell", () => {
  it("reports health and database failure", async () => {
    const context = createTestContext();
    const healthy = await request(context.app).get("/healthz");
    expect(healthy.status).toBe(200);
    expect(healthy.body).toEqual({ status: "ok" });

    context.db.close();
    const unhealthy = await request(context.app).get("/healthz");
    expect(unhealthy.status).toBe(503);
  });

  it("returns JSON for unknown API routes", async () => {
    const context = createTestContext();
    const response = await request(context.app).get("/api/does-not-exist");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("serves the SPA for deep links and keeps API paths as JSON", async () => {
    const context = createTestContext({}, { staticDir: staticFixture() });
    const page = await request(context.app).get("/admin/users");
    expect(page.status).toBe(200);
    expect(page.text).toContain("SPA");

    const missingAsset = await request(context.app).get("/assets/missing.js");
    expect(missingAsset.status).toBe(404);

    const api = await request(context.app).get("/api/missing");
    expect(api.status).toBe(404);
    expect(api.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects foreign origins and non-JSON mutation bodies", async () => {
    const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "never@example.com" });
    const admin = createUserWithRoles(context.db, {
      email: "admin@example.com",
      roles: ["administrator"],
    });
    const cookie = cookieForUser(context.db, admin);

    const foreign = await request(context.app)
      .post("/api/projects")
      .set("Cookie", cookie)
      .set("Origin", "https://evil.example")
      .send({ name: "Nope" });
    expect(foreign.status).toBe(403);

    const textBody = await request(context.app)
      .post("/api/projects")
      .set("Cookie", cookie)
      .set("Origin", "http://localhost:3000")
      .set("Content-Type", "text/plain")
      .send('{"name":"Nope"}');
    expect(textBody.status).toBe(400);

    const allowed = await request(context.app)
      .post("/api/projects")
      .set("Cookie", cookie)
      .set("Origin", "http://localhost:3000")
      .send({ name: "Allowed" });
    expect(allowed.status).toBe(201);
  });

  it("uses the public HTTPS URL for secure auth cookies behind a proxy", async () => {
    const context = createTestContext({ APP_BASE_URL: "https://rbac.example.com" });
    const login = await request(context.app)
      .get("/api/auth/login")
      .set("X-Forwarded-Proto", "https")
      .set("X-Forwarded-Host", "rbac.example.com");
    expect(login.status).toBe(302);
    expect(setCookies(login).join("; ")).toContain("Secure");
  });
});
