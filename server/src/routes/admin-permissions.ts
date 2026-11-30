import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { parseBody, parseId } from "../http.js";
import {
  createPermission,
  type PermissionInput,
} from "../rbac/permissions-create.js";
import { listPermissions } from "../rbac/permissions-list.js";
import { deletePermission, updatePermission } from "../rbac/permissions-mutate.js";

const keySchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Key is required")
  .max(100, "Key is too long")
  .regex(
    /^[a-z0-9-]+(?::[a-z0-9*-]+)+$/,
    "Use namespaced lowercase segments, for example projects:read",
  );

const createSchema = z.object({
  key: keySchema,
  description: z.string().trim().max(300, "Description is too long").default(""),
});

const updateSchema = z.object({
  key: keySchema.optional(),
  description: z.string().trim().max(300, "Description is too long").optional(),
});

export function adminPermissionsRouter(db: Db): Router {
  const router = Router();

  router.get("/permissions", (_req, res) => {
    res.json(listPermissions(db));
  });

  router.post("/permissions", (req, res) => {
    const body: PermissionInput = parseBody(createSchema, req.body);
    res.status(201).json(createPermission(db, body));
  });

  router.patch("/permissions/:id", (req, res) => {
    const permissionId = parseId(req.params.id);
    const body = parseBody(updateSchema, req.body);
    res.json(updatePermission(db, permissionId, body));
  });

  router.delete("/permissions/:id", (req, res) => {
    deletePermission(db, parseId(req.params.id));
    res.status(204).end();
  });

  return router;
}
