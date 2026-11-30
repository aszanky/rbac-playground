import type { Db } from "../db/index.js";
import type { RoleRecord, UserRecord, UserWithRoles } from "./types.js";

const USER_COLUMNS =
  "id, casdoor_sub AS casdoorSub, email, name, avatar_url AS avatarUrl, " +
  "last_login_at AS lastLoginAt, created_at AS createdAt, updated_at AS updatedAt";

export function findUserBySub(db: Db, sub: string): UserRecord | undefined {
  return db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE casdoor_sub = ?`).get(sub) as
    | UserRecord
    | undefined;
}

export function findUserById(db: Db, id: number): UserRecord | undefined {
  return db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id) as
    | UserRecord
    | undefined;
}

export function getRolesForUser(db: Db, userId: number): RoleRecord[] {
  const rows = db
    .prepare(
      `SELECT r.id, r.name, r.description, r.is_builtin AS isBuiltin
       FROM roles r
       JOIN user_roles ur ON ur.role_id = r.id
       WHERE ur.user_id = ?
       ORDER BY r.name COLLATE NOCASE`,
    )
    .all(userId) as Array<Omit<RoleRecord, "isBuiltin"> & { isBuiltin: number }>;
  return rows.map((row) => ({ ...row, isBuiltin: Boolean(row.isBuiltin) }));
}

export function listUsers(db: Db, search?: string): UserWithRoles[] {
  const term = search?.trim();
  const rows = (
    term
      ? db
          .prepare(
            `SELECT ${USER_COLUMNS} FROM users
             WHERE email LIKE ? COLLATE NOCASE OR name LIKE ? COLLATE NOCASE
             ORDER BY name COLLATE NOCASE`,
          )
          .all(`%${term}%`, `%${term}%`)
      : db.prepare(`SELECT ${USER_COLUMNS} FROM users ORDER BY name COLLATE NOCASE`).all()
  ) as UserRecord[];
  return rows.map((row) => ({ ...row, roles: getRolesForUser(db, row.id) }));
}
