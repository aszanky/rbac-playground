import type { Db } from "../db/index.js";
import { getRolesForUser } from "./users.js";
import type { AuthorizationSummary } from "./types.js";

export function getAuthorization(db: Db, userId: number): AuthorizationSummary {
  const roles = getRolesForUser(db, userId);
  const isAdmin = roles.some((role) => role.isBuiltin);

  const permissionRows = isAdmin
    ? (db.prepare("SELECT key FROM permissions ORDER BY key").all() as Array<{ key: string }>)
    : (db
        .prepare(
          `SELECT DISTINCT p.key
           FROM permissions p
           JOIN role_permissions rp ON rp.permission_id = p.id
           JOIN user_roles ur ON ur.role_id = rp.role_id
           WHERE ur.user_id = ?
           ORDER BY p.key`,
        )
        .all(userId) as Array<{ key: string }>);

  return {
    isAdmin,
    roles,
    permissions: permissionRows.map((row) => row.key),
  };
}

export function can(authorization: AuthorizationSummary, permission: string): boolean {
  return authorization.isAdmin || authorization.permissions.includes(permission);
}
