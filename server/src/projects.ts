import type { Db } from "./db/index.js";
import { ApiError } from "./errors.js";

export interface ProjectRecord {
  id: number;
  name: string;
  description: string;
  createdBy: number;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
}

const PROJECT_SELECT =
  "SELECT p.id, p.name, p.description, p.created_by AS createdBy, u.name AS creatorName, " +
  "p.created_at AS createdAt, p.updated_at AS updatedAt " +
  "FROM projects p JOIN users u ON u.id = p.created_by ";

export function listProjects(db: Db): ProjectRecord[] {
  return db.prepare(PROJECT_SELECT + "ORDER BY p.created_at DESC, p.id DESC").all() as ProjectRecord[];
}

export function getProject(db: Db, projectId: number): ProjectRecord | undefined {
  return db.prepare(PROJECT_SELECT + "WHERE p.id = ?").get(projectId) as ProjectRecord | undefined;
}

export function createProject(db: Db, userId: number, name: string, description: string): ProjectRecord {
  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO projects (name, description, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(name, description, userId, now, now);
  return getProject(db, Number(info.lastInsertRowid))!;
}

export function updateProject(
  db: Db,
  projectId: number,
  update: { name?: string; description?: string },
): ProjectRecord {
  const row = getProject(db, projectId);
  if (!row) {
    throw ApiError.notFound("Project not found");
  }
  const name = update.name !== undefined ? update.name : row.name;
  const description = update.description !== undefined ? update.description : row.description;
  db.prepare("UPDATE projects SET name = ?, description = ?, updated_at = ? WHERE id = ?").run(
    name,
    description,
    new Date().toISOString(),
    projectId,
  );
  return getProject(db, projectId)!;
}

export function deleteProject(db: Db, projectId: number): void {
  const info = db.prepare("DELETE FROM projects WHERE id = ?").run(projectId);
  if (info.changes === 0) {
    throw ApiError.notFound("Project not found");
  }
}
