import type { Db } from "./index.js";

interface SeedRole {
  name: string;
  description: string;
  builtin: boolean;
  permissions: string[];
}

const SEED_PERMISSIONS = [
  { key: "projects:read", description: "View projects" },
  { key: "projects:create", description: "Create projects" },
  { key: "projects:update", description: "Edit projects" },
  { key: "projects:delete", description: "Delete projects" },
  { key: "admin:access", description: "Manage roles, permissions, and assignments" },
] as const;

const SEED_ROLES: SeedRole[] = [
  {
    name: "viewer",
    description: "Read-only access to projects",
    builtin: false,
    permissions: ["projects:read"],
  },
  {
    name: "editor",
    description: "Create and edit projects, but not delete them",
    builtin: false,
    permissions: ["projects:read", "projects:create", "projects:update"],
  },
  {
    name: "administrator",
    description: "Full access, including the administration console",
    builtin: true,
    permissions: SEED_PERMISSIONS.map((permission) => permission.key),
  },
];

export function seedCatalog(db: Db): void {
  const seeded = db.prepare("SELECT value FROM app_meta WHERE key = 'seed_version'").get();
  if (seeded) {
    return;
  }

  const now = new Date().toISOString();
  db.transaction(() => {
    const insertPermission = db.prepare(
      "INSERT OR IGNORE INTO permissions (key, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
    );
    for (const permission of SEED_PERMISSIONS) {
      insertPermission.run(permission.key, permission.description, now, now);
    }

    const permissionId = db.prepare("SELECT id FROM permissions WHERE key = ?");
    const insertRole = db.prepare(
      "INSERT OR IGNORE INTO roles (name, description, is_builtin, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
    );
    const roleId = db.prepare("SELECT id FROM roles WHERE name = ?");
    const insertGrant = db.prepare(
      "INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)",
    );

    for (const role of SEED_ROLES) {
      insertRole.run(role.name, role.description, role.builtin ? 1 : 0, now, now);
      const roleRow = roleId.get(role.name) as { id: number };
      for (const key of role.permissions) {
        const permissionRow = permissionId.get(key) as { id: number };
        insertGrant.run(roleRow.id, permissionRow.id);
      }
    }

    db.prepare("INSERT INTO app_meta (key, value) VALUES ('seed_version', '1')").run();
  })();
}
