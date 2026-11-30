import type { Db } from "../db/index.js";
import { ApiError } from "../errors.js";
import type { PermissionRecord } from "./types.js";

export interface PermissionInput {
  key: string;
  description: string;
}

export interface PermissionUpdate {
  key?: string;
  description?: string;
}

function assertUniqueKey(db: Db, key: string, exceptId?: number): void {
  const row = db
    .prepare("SELECT id FROM permissions WHERE key = ? COLLATE NOCASE")
    .get(key) as { id: number } | undefined;
  if (row && row.id !== exceptId) {
    throw ApiError.conflict("A permission with that key already exists");
  }
}

export function createPermission(db: Db, input: PermissionInput): PermissionRecord {
  const key = input.key.trim();
  const description = input.description.trim();
  assertUniqueKey(db, key);
  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO permissions (key, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
    )
    .run(key, description, now, now);
  return { id: Number(info.lastInsertRowid), key, description };
}
