import type { Db } from "../db/index.js";
import { findUserById, findUserBySub } from "./users.js";
import type { UserIdentity, UserRecord } from "./types.js";

export function provisionUser(
  db: Db,
  identity: UserIdentity,
  bootstrapAdminEmails: string[],
): UserRecord {
  const now = new Date().toISOString();
  const email = identity.email.trim().toLowerCase();
  const name = identity.name.trim() || email;
  const avatarUrl = identity.avatarUrl ?? null;

  return db.transaction(() => {
    const existing = findUserBySub(db, identity.sub);
    let user: UserRecord;
    let created = false;

    if (existing) {
      db.prepare(
        "UPDATE users SET email = ?, name = ?, avatar_url = ?, updated_at = ?, last_login_at = ? WHERE id = ?",
      ).run(email, name, avatarUrl, now, now, existing.id);
      user = findUserById(db, existing.id)!;
    } else {
      const info = db
        .prepare(
          "INSERT INTO users (casdoor_sub, email, name, avatar_url, last_login_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(identity.sub, email, name, avatarUrl, now, now, now);
      user = findUserById(db, Number(info.lastInsertRowid))!;
      created = true;
    }

    const adminRole = db
      .prepare("SELECT id FROM roles WHERE is_builtin = 1 ORDER BY id LIMIT 1")
      .get() as { id: number } | undefined;
    if (!adminRole) {
      return user;
    }

    const holdsAdmin = db
      .prepare("SELECT 1 FROM user_roles WHERE user_id = ? AND role_id = ?")
      .get(user.id, adminRole.id);
    let grantAdmin = bootstrapAdminEmails.includes(email);

    if (!grantAdmin && created && bootstrapAdminEmails.length === 0) {
      const row = db
        .prepare(
          "SELECT COUNT(DISTINCT ur.user_id) AS count FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE r.is_builtin = 1",
        )
        .get() as { count: number };
      grantAdmin = row.count === 0;
    }

    if (grantAdmin && !holdsAdmin) {
      db.prepare("INSERT OR IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)").run(
        user.id,
        adminRole.id,
      );
    }
    return user;
  })();
}
