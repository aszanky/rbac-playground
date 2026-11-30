import type { Db } from "../db/index.js";
import type { PermissionRecord, RoleWithPermissions } from "./types.js";

interface RoleRow {
  id: number;
  name: string;
  description: string;
  isBuiltin: number;
}

export function listRoles(db: Db): RoleWithPermissions[] {
  const rows = db
    .prepare(
      "SELECT id, name, description, is_builtin AS isBuiltin FROM roles ORDER BY is_builtin DESC, name COLLATE NOCASE",
    )
    .all() as RoleRow[];

  const counts = new Map<number, number>();
  const countRows = db
    .prepare("SELECT role_id AS roleId, COUNT(*) AS count FROM user_roles GROUP BY role_id")
    .all() as Array<{ roleId: number; count: number }>;
  for (const row of countRows) {
    counts.set(row.roleId, row.count);
  }

  const allPermissions = db
    .prepare("SELECT id, key, description FROM permissions ORDER BY key")
    .all() as PermissionRecord[];

  const grouped = new Map<number, PermissionRecord[]>();
  const grants = db
    .prepare(
      "SELECT rp.role_id AS roleId, p.id, p.key, p.description FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id ORDER BY p.key",
    )
    .all() as Array<PermissionRecord & { roleId: number }>;
  for (const grant of grants) {
    const list = grouped.get(grant.roleId) ?? [];
    list.push({ id: grant.id, key: grant.key, description: grant.description });
    grouped.set(grant.roleId, list);
  }

  return rows.map((row) => {
    const isBuiltin = Boolean(row.isBuiltin);
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      isBuiltin,
      permissions: isBuiltin ? allPermissions : (grouped.get(row.id) ?? []),
      userCount: counts.get(row.id) ?? 0,
    };
  });
}

export function getRoleWithPermissions(db: Db, roleId: number): RoleWithPermissions | undefined {
  return listRoles(db).find((role) => role.id === roleId);
}
