import type { Db } from "../db/index.js";
import { ApiError } from "../errors.js";
import { getRoleWithPermissions } from "./roles-list.js";
import type { RoleWithPermissions } from "./types.js";

export interface RoleInput {
  name: string;
  description: string;
  permissionIds: number[];
}

export interface RoleUpdate {
  name?: string;
  description?: string;
}

function uniquePermissionIds(db: Db, ids: number[]): number[] {
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return unique;
  }
  const placeholders = unique.map(() => "?").join(", ");
  const rows = db
    .prepare("SELECT id FROM permissions WHERE id IN (" + placeholders + ")")
    .all(...unique) as Array<{ id: number }>;
  if (rows.length !== unique.length) {
    throw ApiError.validation("One or more permissions do not exist", {
      permissionIds: "Unknown permission",
    });
  }
  return unique;
}

function assertUniqueName(db: Db, name: string, exceptId?: number): void {
  const row = db
    .prepare("SELECT id FROM roles WHERE name = ? COLLATE NOCASE")
    .get(name) as { id: number } | undefined;
  if (row && row.id !== exceptId) {
    throw ApiError.conflict("A role with that name already exists");
  }
}

export function createRole(db: Db, input: RoleInput): RoleWithPermissions {
  const name = input.name.trim();
  const description = input.description.trim();
  assertUniqueName(db, name);
  const permissionIds = uniquePermissionIds(db, input.permissionIds);
  const now = new Date().toISOString();

  const roleId = db.transaction(() => {
    const info = db
      .prepare(
        "INSERT INTO roles (name, description, is_builtin, created_at, updated_at) VALUES (?, ?, 0, ?, ?)",
      )
      .run(name, description, now, now);
    const id = Number(info.lastInsertRowid);
    const insert = db.prepare(
      "INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)",
    );
    for (const permissionId of permissionIds) {
      insert.run(id, permissionId);
    }
    return id;
  })();

  return getRoleWithPermissions(db, roleId)!;
}

export function updateRole(db: Db, roleId: number, update: RoleUpdate): RoleWithPermissions {
  const row = db
    .prepare("SELECT id, name, description, is_builtin AS isBuiltin FROM roles WHERE id = ?")
    .get(roleId) as
    | { id: number; name: string; description: string; isBuiltin: number }
    | undefined;
  if (!row) {
    throw ApiError.notFound("Role not found");
  }
  if (row.isBuiltin) {
    throw ApiError.conflict("The built-in administrator role is read-only");
  }

  const name = update.name !== undefined ? update.name.trim() : row.name;
  const description = update.description !== undefined ? update.description.trim() : row.description;
  assertUniqueName(db, name, roleId);

  db.prepare("UPDATE roles SET name = ?, description = ?, updated_at = ? WHERE id = ?").run(
    name,
    description,
    new Date().toISOString(),
    roleId,
  );

  return getRoleWithPermissions(db, roleId)!;
}

export function deleteRole(db: Db, roleId: number): void {
  const row = db
    .prepare("SELECT is_builtin AS isBuiltin FROM roles WHERE id = ?")
    .get(roleId) as { isBuiltin: number } | undefined;
  if (!row) {
    throw ApiError.notFound("Role not found");
  }
  if (row.isBuiltin) {
    throw ApiError.conflict("The built-in administrator role cannot be deleted");
  }
  db.prepare("DELETE FROM roles WHERE id = ?").run(roleId);
}

export function setRolePermissions(
  db: Db,
  roleId: number,
  permissionIds: number[],
): RoleWithPermissions {
  const row = db
    .prepare("SELECT is_builtin AS isBuiltin FROM roles WHERE id = ?")
    .get(roleId) as { isBuiltin: number } | undefined;
  if (!row) {
    throw ApiError.notFound("Role not found");
  }
  if (row.isBuiltin) {
    throw ApiError.conflict("The built-in administrator role is read-only");
  }
  const ids = uniquePermissionIds(db, permissionIds);

  db.transaction(() => {
    db.prepare("DELETE FROM role_permissions WHERE role_id = ?").run(roleId);
    const insert = db.prepare(
      "INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)",
    );
    for (const permissionId of ids) {
      insert.run(roleId, permissionId);
    }
    db.prepare("UPDATE roles SET updated_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      roleId,
    );
  })();

  return getRoleWithPermissions(db, roleId)!;
}
