import { Router } from "express";
import type { Db } from "../db/index.js";
import { requirePermission } from "../middleware.js";
import { adminPermissionsRouter } from "./admin-permissions.js";
import { adminRolesRouter } from "./admin-roles.js";
import { adminUsersRouter } from "./admin-users.js";

export function adminRouter(db: Db): Router {
  const router = Router();
  router.use(requirePermission("admin:access"));
  router.use(adminUsersRouter(db));
  router.use(adminRolesRouter(db));
  router.use(adminPermissionsRouter(db));
  return router;
}
