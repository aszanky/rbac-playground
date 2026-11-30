import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { parseBody, parseId } from "../http.js";
import { requirePermission } from "../middleware.js";
import {
  createProject,
  deleteProject,
  listProjects,
  updateProject,
} from "../projects.js";

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  description: z.string().trim().max(500, "Description is too long").default(""),
});

const updateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long").optional(),
  description: z.string().trim().max(500, "Description is too long").optional(),
});

export function projectsRouter(db: Db): Router {
  const router = Router();

  router.get("/projects", requirePermission("projects:read"), (_req, res) => {
    res.json(listProjects(db));
  });

  router.post("/projects", requirePermission("projects:create"), (req, res) => {
    const body = parseBody(createSchema, req.body);
    res.status(201).json(createProject(db, req.auth!.user.id, body.name, body.description));
  });

  router.patch("/projects/:id", requirePermission("projects:update"), (req, res) => {
    const projectId = parseId(req.params.id);
    const body = parseBody(updateSchema, req.body);
    res.json(updateProject(db, projectId, body));
  });

  router.delete("/projects/:id", requirePermission("projects:delete"), (req, res) => {
    deleteProject(db, parseId(req.params.id));
    res.status(204).end();
  });

  return router;
}
