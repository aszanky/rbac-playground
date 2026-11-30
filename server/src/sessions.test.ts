import { describe, expect, it } from "vitest";
import type { Db } from "./db/index.js";
import {
  createSession,
  deleteSession,
  findSession,
  purgeExpiredSessions,
} from "./sessions.js";
import { createTestContext } from "./test/helpers.js";

function makeUser(db: Db): number {
  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO users (casdoor_sub, email, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run("sub-" + Math.random(), "user@example.com", "User", now, now);
  return Number(info.lastInsertRowid);
}

describe("sessions", () => {
  it("creates, finds, and deletes a session", () => {
    const context = createTestContext();
    const userId = makeUser(context.db);
    const session = createSession(context.db, userId, 168);
    expect(findSession(context.db, session.id, 168)?.userId).toBe(userId);
    deleteSession(context.db, session.id);
    expect(findSession(context.db, session.id, 168)).toBeNull();
  });

  it("deletes expired sessions", () => {
    const context = createTestContext();
    const userId = makeUser(context.db);
    const expired = new Date(Date.now() - 60_000).toISOString();
    context.db
      .prepare(
        "INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run("expired-session", userId, expired, expired, expired);

    expect(findSession(context.db, "expired-session", 168)).toBeNull();
    const row = context.db
      .prepare("SELECT 1 FROM sessions WHERE id = ?")
      .get("expired-session");
    expect(row).toBeUndefined();
  });

  it("extends the expiry at most once per hour of activity", () => {
    const context = createTestContext();
    const userId = makeUser(context.db);
    const session = createSession(context.db, userId, 168);
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    context.db
      .prepare("UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?")
      .run(twoHoursAgo, new Date(Date.now() + 60_000).toISOString(), session.id);

    expect(findSession(context.db, session.id, 168)).not.toBeNull();
    const row = context.db
      .prepare("SELECT expires_at AS expiresAt FROM sessions WHERE id = ?")
      .get(session.id) as { expiresAt: string };
    expect(new Date(row.expiresAt).getTime()).toBeGreaterThan(
      Date.now() + 167 * 60 * 60 * 1000,
    );
  });

  it("purges expired rows", () => {
    const context = createTestContext();
    const userId = makeUser(context.db);
    const expired = new Date(Date.now() - 60_000).toISOString();
    context.db
      .prepare(
        "INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run("stale", userId, expired, expired, expired);
    purgeExpiredSessions(context.db);
    expect(context.db.prepare("SELECT 1 FROM sessions WHERE id = 'stale'").get()).toBeUndefined();
  });
});
