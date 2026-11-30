import { describe, expect, it } from "vitest";
import { openDatabase } from "./db/index.js";
import { migrate } from "./db/migrate.js";
import { seedCatalog } from "./db/seed.js";
import { createRole, deleteRole } from "./rbac/roles-write.js";
import { createPermission, deletePermission } from "./rbac/index.js";

function freshDb() {
  const db = openDatabase(":memory:");
  migrate(db);
  seedCatalog(db);
  return db;
}

describe("migrations", () => {
  it("creates the schema once and is idempotent", () => {
    const db = openDatabase(":memory:");
    migrate(db);
    migrate(db);
    expect(Number(db.pragma("user_version", { simple: true }))).toBe(1);
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all() as Array<{ name: string }>;
    const names = tables.map((table) => table.name);
    for (const table of [
      "users",
      "roles",
      "permissions",
      "user_roles",
      "role_permissions",
      "sessions",
      "projects",
    ]) {
      expect(names).toContain(table);
    }
  });
});

describe("seed catalog", () => {
  it("creates the expected permissions and role grants", () => {
    const db = freshDb();
    const keyRows = db
      .prepare("SELECT key FROM permissions ORDER BY key")
      .all() as Array<{ key: string }>;
    const keys = keyRows.map((row) => row.key);
    expect(keys).toEqual([
      "admin:access",
      "projects:create",
      "projects:delete",
      "projects:read",
      "projects:update",
    ]);

    const grant = (role: string) => {
      const rows = db
        .prepare(
          "SELECT p.key FROM permissions p JOIN role_permissions rp ON rp.permission_id = p.id JOIN roles r ON r.id = rp.role_id WHERE r.name = ? ORDER BY p.key",
        )
        .all(role) as Array<{ key: string }>;
      return rows.map((row) => row.key);
    };

    expect(grant("viewer")).toEqual(["projects:read"]);
    expect(grant("editor")).toEqual(["projects:create", "projects:read", "projects:update"]);
    expect(grant("administrator")).toEqual(keys);
  });

  it("does not overwrite administrator edits on reseed", () => {
    const db = freshDb();
    db.prepare("UPDATE roles SET description = 'edited' WHERE name = 'viewer'").run();
    seedCatalog(db);
    const row = db
      .prepare("SELECT description FROM roles WHERE name = 'viewer'")
      .get() as { description: string };
    expect(row.description).toBe("edited");
    const count = db.prepare("SELECT COUNT(*) AS count FROM roles").get() as { count: number };
    expect(count.count).toBe(3);
  });

  it("cascades role and permission deletions", () => {
    const db = freshDb();
    const now = new Date().toISOString();
    const user = db
      .prepare(
        "INSERT INTO users (casdoor_sub, email, name, created_at, updated_at) VALUES ('s', 'a@example.com', 'A', ?, ?)",
      )
      .run(now, now);
    const userId = Number(user.lastInsertRowid);
    const permissionId = db.prepare("SELECT id FROM permissions WHERE key = 'projects:read'").get() as {
      id: number;
    };

    const role = createRole(db, {
      name: "temporary",
      description: "",
      permissionIds: [permissionId.id],
    });
    db.prepare("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)").run(userId, role.id);
    deleteRole(db, role.id);
    const userRoleCount = db
      .prepare("SELECT COUNT(*) AS count FROM user_roles")
      .get() as { count: number };
    expect(userRoleCount.count).toBe(0);

    const customPermission = createPermission(db, { key: "custom:read", description: "" });
    const roleWithPermission = createRole(db, {
      name: "other",
      description: "",
      permissionIds: [customPermission.id],
    });
    deletePermission(db, customPermission.id);
    const remainingGrants = db
      .prepare("SELECT COUNT(*) AS count FROM role_permissions WHERE role_id = ?")
      .get(roleWithPermission.id) as { count: number };
    expect(remainingGrants.count).toBe(0);
  });
});
