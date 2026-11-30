import request from "supertest";
import { describe, expect, it } from "vitest";
import { cookieForUser, createTestContext, createUserWithRoles } from "./test/helpers.js";

function setup() {
  const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "never@example.com" });
  const admin = createUserWithRoles(context.db, {
    email: "admin@example.com",
    name: "Admin",
    roles: ["administrator"],
  });
  const editor = createUserWithRoles(context.db, {
    email: "editor@example.com",
    name: "Editor",
    roles: ["editor"],
  });
  const viewer = createUserWithRoles(context.db, {
    email: "viewer@example.com",
    name: "Viewer",
    roles: ["viewer"],
  });
  return {
    ...context,
    admin,
    editor,
    viewer,
    adminCookie: cookieForUser(context.db, admin),
    editorCookie: cookieForUser(context.db, editor),
    viewerCookie: cookieForUser(context.db, viewer),
  };
}

describe("projects API", () => {
  it("lists projects for readers and blocks users without read access", async () => {
    const context = setup();
    const list = await request(context.app)
      .get("/api/projects")
      .set("Cookie", context.viewerCookie);
    expect(list.status).toBe(200);
    expect(list.body).toEqual([]);

    const noRoles = createUserWithRoles(context.db, { email: "none@example.com" });
    const denied = await request(context.app)
      .get("/api/projects")
      .set("Cookie", cookieForUser(context.db, noRoles));
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });

  it("lets editors create projects and records the creator", async () => {
    const context = setup();
    const created = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.editorCookie)
      .send({ name: "Alpha", description: "First project" });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("Alpha");
    expect(created.body.createdBy).toBe(context.editor.id);
    expect(created.body.creatorName).toBe("Editor");

    const list = await request(context.app)
      .get("/api/projects")
      .set("Cookie", context.viewerCookie);
    expect(list.body).toHaveLength(1);
  });

  it("blocks creation for viewers", async () => {
    const context = setup();
    const denied = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.viewerCookie)
      .send({ name: "Nope", description: "" });
    expect(denied.status).toBe(403);
    const count = context.db.prepare("SELECT COUNT(*) AS count FROM projects").get() as {
      count: number;
    };
    expect(count.count).toBe(0);
  });

  it("updates projects with validation and reports missing records", async () => {
    const context = setup();
    const created = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.editorCookie)
      .send({ name: "Alpha", description: "" });

    const updated = await request(context.app)
      .patch("/api/projects/" + created.body.id)
      .set("Cookie", context.editorCookie)
      .send({ name: "Beta", description: "Changed" });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe("Beta");

    const invalid = await request(context.app)
      .patch("/api/projects/" + created.body.id)
      .set("Cookie", context.editorCookie)
      .send({ name: "", description: "x".repeat(501) });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.fields.name).toBeTruthy();
    expect(invalid.body.error.fields.description).toBeTruthy();

    const missing = await request(context.app)
      .patch("/api/projects/9999")
      .set("Cookie", context.editorCookie)
      .send({ name: "Ghost" });
    expect(missing.status).toBe(404);
  });

  it("allows only administrators to delete projects", async () => {
    const context = setup();
    const created = await request(context.app)
      .post("/api/projects")
      .set("Cookie", context.editorCookie)
      .send({ name: "Alpha", description: "" });

    const denied = await request(context.app)
      .delete("/api/projects/" + created.body.id)
      .set("Cookie", context.editorCookie);
    expect(denied.status).toBe(403);

    const removed = await request(context.app)
      .delete("/api/projects/" + created.body.id)
      .set("Cookie", context.adminCookie);
    expect(removed.status).toBe(204);

    const list = await request(context.app)
      .get("/api/projects")
      .set("Cookie", context.viewerCookie);
    expect(list.body).toEqual([]);
  });
});
