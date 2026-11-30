import request from "supertest";
import { describe, expect, it } from "vitest";
import {
  cookieForUser,
  createTestContext,
  createUserWithRoles,
  permissionId,
  roleId,
} from "./test/helpers.js";

function setup() {
  const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "never@example.com" });
  const admin = createUserWithRoles(context.db, {
    email: "admin@example.com",
    roles: ["administrator"],
  });
  const viewer = createUserWithRoles(context.db, {
    email: "viewer@example.com",
    roles: ["viewer"],
  });
  return {
    ...context,
    admin,
    viewer,
    adminCookie: cookieForUser(context.db, admin),
    viewerCookie: cookieForUser(context.db, viewer),
  };
}

describe("admin permission management", () => {
  it("creates, updates, rejects duplicates, and validates keys", async () => {
    const context = setup();
    const created = await request(context.app)
      .post("/api/admin/permissions")
      .set("Cookie", context.adminCookie)
      .send({ key: "reports:view", description: "View reports" });
    expect(created.status).toBe(201);
    expect(created.body.key).toBe("reports:view");

    const duplicate = await request(context.app)
      .post("/api/admin/permissions")
      .set("Cookie", context.adminCookie)
      .send({ key: "Reports:View", description: "" });
    expect(duplicate.status).toBe(409);

    const invalid = await request(context.app)
      .post("/api/admin/permissions")
      .set("Cookie", context.adminCookie)
      .send({ key: "Bad Key", description: "" });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields.key).toBeTruthy();

    const updated = await request(context.app)
      .patch("/api/admin/permissions/" + created.body.id)
      .set("Cookie", context.adminCookie)
      .send({ description: "Updated" });
    expect(updated.body.description).toBe("Updated");
  });

  it("removes deleted permissions from roles", async () => {
    const context = setup();
    const permission = await request(context.app)
      .post("/api/admin/permissions")
      .set("Cookie", context.adminCookie)
      .send({ key: "reports:export", description: "" });
    const role = await request(context.app)
      .post("/api/admin/roles")
      .set("Cookie", context.adminCookie)
      .send({ name: "reporter", description: "", permissionIds: [permission.body.id] });

    const removed = await request(context.app)
      .delete("/api/admin/permissions/" + permission.body.id)
      .set("Cookie", context.adminCookie);
    expect(removed.status).toBe(204);

    const roles = await request(context.app)
      .get("/api/admin/roles")
      .set("Cookie", context.adminCookie);
    const reporter = roles.body.find((item: { id: number }) => item.id === role.body.id);
    expect(reporter.permissions).toEqual([]);
  });
});

describe("user role assignment", () => {
  it("applies grants and revocations to the next request", async () => {
    const context = setup();
    const deniedBefore = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.viewerCookie)
      .send({ name: "Before", description: "" });
    expect(deniedBefore.status).toBe(403);

    const assigned = await request(context.app)
      .put("/api/admin/users/" + context.viewer.id + "/roles")
      .set("Cookie", context.adminCookie)
      .send({ roleIds: [roleId(context.db, "editor")] });
    expect(assigned.status).toBe(200);
    expect(assigned.body.map((role: { name: string }) => role.name)).toEqual(["editor"]);

    const allowedAfter = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.viewerCookie)
      .send({ name: "After", description: "" });
    expect(allowedAfter.status).toBe(201);

    await request(context.app)
      .put("/api/admin/users/" + context.viewer.id + "/roles")
      .set("Cookie", context.adminCookie)
      .send({ roleIds: [] });
    const deniedAgain = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.viewerCookie)
      .send({ name: "Again", description: "" });
    expect(deniedAgain.status).toBe(403);
  });

  it("protects the last administrator and rejects unknown roles", async () => {
    const context = setup();
    const removeLast = await request(context.app)
      .put("/api/admin/users/" + context.admin.id + "/roles")
      .set("Cookie", context.adminCookie)
      .send({ roleIds: [] });
    expect(removeLast.status).toBe(409);

    await request(context.app)
      .put("/api/admin/users/" + context.viewer.id + "/roles")
      .set("Cookie", context.adminCookie)
      .send({ roleIds: [roleId(context.db, "administrator")] });
    const removeFirst = await request(context.app)
      .put("/api/admin/users/" + context.admin.id + "/roles")
      .set("Cookie", context.adminCookie)
      .send({ roleIds: [] });
    expect(removeFirst.status).toBe(200);

    const unknown = await request(context.app)
      .put("/api/admin/users/" + context.viewer.id + "/roles")
      .set("Cookie", context.viewerCookie)
      .send({ roleIds: [9999] });
    expect(unknown.status).toBe(400);
    expect(unknown.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("uses the seeded permission catalog", async () => {
    const context = setup();
    expect(permissionId(context.db, "admin:access")).toBeGreaterThan(0);
    const roles = await request(context.app)
      .get("/api/admin/roles")
      .set("Cookie", context.adminCookie);
    expect(roles.body.find((role: { name: string }) => role.name === "viewer").permissions).toHaveLength(
      1,
    );
  });
});
