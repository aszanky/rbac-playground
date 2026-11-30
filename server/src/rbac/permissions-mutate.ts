import type { Db } from "../db/index.js";
import { ApiError } from "../errors.js";
import type { PermissionRecord } from "./types.js";
import type { PermissionUpdate } from "./permissions-create.js";

export function updatePermission(
  db: Db,
  permissionId: number,
  update: PermissionUpdate,
): PermissionRecord {
  const row = db
    .prepare("SELECT id, key, description FROM permissions WHERE id = ?")
    .get(permissionId) as PermissionRecord | undefined;
  if (!row) {
    throw ApiError.notFound("Permission not found");
  }

  const key = update.key !== undefined ? update.key.trim() : row.key;
  const description =
    update.description !== undefined ? update.description.trim() : row.description;

  const duplicate = db
    .prepare("SELECT id FROM permissions WHERE key = ? COLLATE NOCASE")
    .get(key) as { id: number } | undefined;
  if (duplicate && duplicate.id !== permissionId) {
    throw ApiError.conflict("A permission with that key already exists");
  }

  db.prepare("UPDATE permissions SET key = ?, description = ?, updated_at = ? WHERE id = ?").run(
    key,
    description,
    new Date().toISOString(),
    permissionId,
  );
  return { id: permissionId, key, description };
}

export function deletePermission(db: Db, permissionId: number): void {
  const info = db.prepare("DELETE FROM permissions WHERE id = ?").run(permissionId);
  if (info.changes === 0) {
    throw ApiError.notFound("Permission not found");
  }
}
