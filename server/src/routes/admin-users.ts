import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/index.js";
import { parseBody, parseId } from "../http.js";
import { setUserRoles } from "../rbac/assignments.js";
import { listUsers } from "../rbac/users.js";

const rolesSchema = z.object({
  roleIds: z.array(z.number().int().positive()),
});

export function adminUsersRouter(db: Db): Router {
  const router = Router();

  router.get("/users", (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    res.json(listUsers(db, search));
  });

  router.put("/users/:id/roles", (req, res) => {
    const userId = parseId(req.params.id);
    const body = parseBody(rolesSchema, req.body);
    res.json(setUserRoles(db, userId, body.roleIds));
  });

  return router;
}
