import { randomBytes } from "node:crypto";
import type { Db } from "./db/index.js";

export const SESSION_COOKIE = "rbac_session";

interface SessionRow {
  id: string;
  userId: number;
  lastSeenAt: string;
  expiresAt: string;
}

export interface SessionRef {
  id: string;
  userId: number;
}

export function createSession(db: Db, userId: number, ttlHours: number): SessionRef {
  const id = randomBytes(32).toString("base64url");
  const now = new Date();
  const lastSeenAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000).toISOString();
  db.prepare(
    "INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
  ).run(id, userId, lastSeenAt, lastSeenAt, expiresAt);
  return { id, userId };
}

export function findSession(db: Db, sessionId: string, ttlHours: number): SessionRef | null {
  const row = db
    .prepare(
      "SELECT id, user_id AS userId, last_seen_at AS lastSeenAt, expires_at AS expiresAt FROM sessions WHERE id = ?",
    )
    .get(sessionId) as SessionRow | undefined;
  if (!row) {
    return null;
  }

  const now = new Date();
  if (new Date(row.expiresAt) <= now) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
    return null;
  }

  const oneHourAgo = now.getTime() - 60 * 60 * 1000;
  if (new Date(row.lastSeenAt).getTime() <= oneHourAgo) {
    const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000).toISOString();
    db.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?").run(
      now.toISOString(),
      expiresAt,
      sessionId,
    );
  }

  return { id: row.id, userId: row.userId };
}

export function deleteSession(db: Db, sessionId: string): void {
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

export function purgeExpiredSessions(db: Db): void {
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(new Date().toISOString());
}
