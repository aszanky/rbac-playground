import type { Me, PermissionWithUsage, RoleWithPermissions, UserWithRoles } from "../lib/types.js";

export const adminMe: Me = {
  user: {
    id: 1,
    email: "admin@example.com",
    name: "Ada Admin",
    avatarUrl: null,
    lastLoginAt: "2026-01-02T10:00:00.000Z",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
  },
  roles: [{ id: 3, name: "administrator", description: "Full access", isBuiltin: true }],
  permissions: [
    "admin:access",
    "projects:create",
    "projects:delete",
    "projects:read",
    "projects:update",
  ],
  isAdmin: true,
};

export const editorMe: Me = {
  user: {
    id: 2,
    email: "editor@example.com",
    name: "Eve Editor",
    avatarUrl: null,
    lastLoginAt: "2026-01-02T10:00:00.000Z",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
  },
  roles: [{ id: 2, name: "editor", description: "Create and edit projects", isBuiltin: false }],
  permissions: ["projects:create", "projects:read", "projects:update"],
  isAdmin: false,
};

export const viewerMe: Me = {
  user: {
    id: 3,
    email: "viewer@example.com",
    name: "Vic Viewer",
    avatarUrl: null,
    lastLoginAt: "2026-01-02T10:00:00.000Z",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
  },
  roles: [{ id: 1, name: "viewer", description: "Read-only access", isBuiltin: false }],
  permissions: ["projects:read"],
  isAdmin: false,
};

export const noRoleMe: Me = {
  user: {
    id: 4,
    email: "new@example.com",
    name: "New User",
    avatarUrl: null,
    lastLoginAt: "2026-01-02T10:00:00.000Z",
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
  },
  roles: [],
  permissions: [],
  isAdmin: false,
};

export const viewerRole: RoleWithPermissions = {
  id: 1,
  name: "viewer",
  description: "Read-only access to projects",
  isBuiltin: false,
  userCount: 1,
  permissions: [{ id: 4, key: "projects:read", description: "View projects" }],
};

export const administratorRole: RoleWithPermissions = {
  id: 3,
  name: "administrator",
  description: "Full access, including the administration console",
  isBuiltin: true,
  userCount: 1,
  permissions: [
    { id: 1, key: "admin:access", description: "Manage roles, permissions, and assignments" },
    { id: 2, key: "projects:create", description: "Create projects" },
    { id: 3, key: "projects:delete", description: "Delete projects" },
    { id: 4, key: "projects:read", description: "View projects" },
    { id: 5, key: "projects:update", description: "Edit projects" },
  ],
};

export const catalog: PermissionWithUsage[] = [
  { id: 1, key: "admin:access", description: "Manage roles", roleCount: 1 },
  { id: 2, key: "projects:create", description: "Create projects", roleCount: 1 },
  { id: 3, key: "projects:delete", description: "Delete projects", roleCount: 1 },
  { id: 4, key: "projects:read", description: "View projects", roleCount: 2 },
  { id: 5, key: "projects:update", description: "Edit projects", roleCount: 1 },
];

export const viewerUser: UserWithRoles = {
  id: 3,
  email: "viewer@example.com",
  name: "Vic Viewer",
  avatarUrl: null,
  lastLoginAt: "2026-01-02T10:00:00.000Z",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
  roles: [{ id: 1, name: "viewer", description: "Read-only access", isBuiltin: false }],
};
