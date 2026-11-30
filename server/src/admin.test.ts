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
    name: "Ada Admin",
    roles: ["administrator"],
  });
  const editor = createUserWithRoles(context.db, {
    email: "editor@example.com",
    name: "Eve Editor",
    roles: ["editor"],
  });
  const viewer = createUserWithRoles(context.db, {
    email: "viewer@example.com",
    name: "Vic Viewer",
    roles: ["viewer"],
  });
  return {
    ...context,
    admin,
    editor,
    viewer,
    adminCookie: cookieForUser(context.db, admin),
    viewerCookie: cookieForUser(context.db, viewer),
  };
}

describe("admin access", () => {
  it("requires authentication and administrator access", async () => {
    const context = setup();
    const anonymous = await request(context.app).get("/api/admin/users");
    expect(anonymous.status).toBe(401);

    const forbidden = await request(context.app)
      .get("/api/admin/users")
      .set("Cookie", context.viewerCookie);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");

    const allowed = await request(context.app)
      .get("/api/admin/users")
      .set("Cookie", context.adminCookie);
    expect(allowed.status).toBe(200);
    expect(allowed.body).toHaveLength(3);
  });

  it("lists and searches users with roles and last sign-in", async () => {
    const context = setup();
    const all = await request(context.app)
      .get("/api/admin/users")
      .set("Cookie", context.adminCookie);
    const editor = all.body.find((user: { email: string }) => user.email === "editor@example.com");
    expect(editor.roles.map((role: { name: string }) => role.name)).toEqual(["editor"]);
    expect(editor.lastLoginAt).toBeTruthy();

    const search = await request(context.app)
      .get("/api/admin/users")
      .query({ search: "Ada" })
      .set("Cookie", context.adminCookie);
    expect(search.body).toHaveLength(1);
    expect(search.body[0].email).toBe("admin@example.com");

    const none = await request(context.app)
      .get("/api/admin/users")
      .query({ search: "zzzz" })
      .set("Cookie", context.adminCookie);
    expect(none.body).toEqual([]);
  });
});

describe("admin role management", () => {
  it("creates, renames, and deletes roles", async () => {
    const context = setup();
    const created = await request(context.app)
      .post("/api/admin/roles")
      .set("Cookie", context.adminCookie)
      .send({
        name: "reviewer",
        description: "Reviews projects",
        permissionIds: [permissionId(context.db, "projects:read")],
      });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("reviewer");
    expect(created.body.permissions).toHaveLength(1);

    const duplicate = await request(context.app)
      .post("/api/admin/roles")
      .set("Cookie", context.adminCookie)
      .send({ name: "REVIEWER", description: "", permissionIds: [] });
    expect(duplicate.status).toBe(409);

    const renamed = await request(context.app)
      .patch("/api/admin/roles/" + created.body.id)
      .set("Cookie", context.adminCookie)
      .send({ name: "reviewer-two" });
    expect(renamed.status).toBe(200);
    expect(renamed.body.name).toBe("reviewer-two");

    const grants = await request(context.app)
      .put("/api/admin/roles/" + created.body.id + "/permissions")
      .set("Cookie", context.adminCookie)
      .send({
        permissionIds: [
          permissionId(context.db, "projects:read"),
          permissionId(context.db, "projects:update"),
        ],
      });
    expect(grants.body.permissions).toHaveLength(2);

    const removed = await request(context.app)
      .delete("/api/admin/roles/" + created.body.id)
      .set("Cookie", context.adminCookie);
    expect(removed.status).toBe(204);
  });

  it("keeps the built-in administrator role read-only", async () => {
    const context = setup();
    const adminRoleId = roleId(context.db, "administrator");
    const patch = await request(context.app)
      .patch("/api/admin/roles/" + adminRoleId)
      .set("Cookie", context.adminCookie)
      .send({ name: "root" });
    expect(patch.status).toBe(409);

    const permissions = await request(context.app)
      .put("/api/admin/roles/" + adminRoleId + "/permissions")
      .set("Cookie", context.adminCookie)
      .send({ permissionIds: [] });
    expect(permissions.status).toBe(409);

    const remove = await request(context.app)
      .delete("/api/admin/roles/" + adminRoleId)
      .set("Cookie", context.adminCookie);
    expect(remove.status).toBe(409);
  });
});
