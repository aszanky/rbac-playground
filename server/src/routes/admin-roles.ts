import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { parseBody, parseId } from "../http.js";
import { listRoles } from "../rbac/roles-list.js";
import {
  createRole,
  deleteRole,
  setRolePermissions,
  updateRole,
} from "../rbac/roles-write.js";

const createSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60, "Name is too long"),
  description: z.string().trim().max(300, "Description is too long").default(""),
  permissionIds: z.array(z.number().int().positive()).default([]),
});

const updateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60, "Name is too long").optional(),
  description: z.string().trim().max(300, "Description is too long").optional(),
});

const permissionsSchema = z.object({
  permissionIds: z.array(z.number().int().positive()),
});

export function adminRolesRouter(db: Db): Router {
  const router = Router();

  router.get("/roles", (_req, res) => {
    res.json(listRoles(db));
  });

  router.post("/roles", (req, res) => {
    const body = parseBody(createSchema, req.body);
    res.status(201).json(createRole(db, body));
  });

  router.patch("/roles/:id", (req, res) => {
    const roleId = parseId(req.params.id);
    const body = parseBody(updateSchema, req.body);
    res.json(updateRole(db, roleId, body));
  });

  router.delete("/roles/:id", (req, res) => {
    deleteRole(db, parseId(req.params.id));
    res.status(204).end();
  });

  router.put("/roles/:id/permissions", (req, res) => {
    const roleId = parseId(req.params.id);
    const body = parseBody(permissionsSchema, req.body);
    res.json(setRolePermissions(db, roleId, body.permissionIds));
  });

  return router;
}
