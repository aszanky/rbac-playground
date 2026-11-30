import type { Db } from "../db/index.js";
import type { PermissionWithUsage } from "./types.js";

export function listPermissions(db: Db): PermissionWithUsage[] {
  const rows = db
    .prepare(
      "SELECT p.id, p.key, p.description, COUNT(rp.role_id) AS roleCount " +
        "FROM permissions p LEFT JOIN role_permissions rp ON rp.permission_id = p.id " +
        "GROUP BY p.id ORDER BY p.key COLLATE NOCASE",
    )
    .all() as PermissionWithUsage[];
  return rows.map((row) => ({ ...row, roleCount: Number(row.roleCount) }));
}
