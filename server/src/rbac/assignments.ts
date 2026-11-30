import type { Db } from "../db/index.js";
import { ApiError } from "../errors.js";
import { findUserById, getRolesForUser } from "./users.js";
import type { RoleRecord } from "./types.js";

export function setUserRoles(db: Db, userId: number, roleIds: number[]): RoleRecord[] {
  const ids = [...new Set(roleIds)];

  return db.transaction(() => {
    if (!findUserById(db, userId)) {
      throw ApiError.notFound("User not found");
    }

    if (ids.length > 0) {
      const placeholders = ids.map(() => "?").join(", ");
      const existing = db
        .prepare(`SELECT id FROM roles WHERE id IN (${placeholders})`)
        .all(...ids) as Array<{ id: number }>;
      if (existing.length !== ids.length) {
        throw ApiError.validation("One or more roles do not exist", {
          roleIds: "Unknown role",
        });
      }
    }

    const adminRole = db
      .prepare("SELECT id FROM roles WHERE is_builtin = 1 ORDER BY id LIMIT 1")
      .get() as { id: number } | undefined;

    if (adminRole) {
      const currentlyAdmin = db
        .prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = ?")
        .get(userId, adminRole.id);
      const nextIsAdmin = ids.includes(adminRole.id);

      if (currentlyAdmin && !nextIsAdmin) {
        const others = db
          .prepare(
            "SELECT COUNT(DISTINCT ur.user_id) AS count FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.is_builtin = 1 AND ur.user_id <> ?",
          )
          .get(userId) as { count: number };
        if (others.count === 0) {
          throw ApiError.conflict("The last administrator cannot be removed");
        }
      }
    }

    db.prepare("DELETE FROM user_roles WHERE user_id = ?").run(userId);
    const insert = db.prepare("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)");
    for (const roleId of ids) {
      insert.run(userId, roleId);
    }

    return getRolesForUser(db, userId);
  })();
}
