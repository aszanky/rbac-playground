import type {
  Me,
  PermissionInput,
  PermissionWithUsage,
  Project,
  ProjectInput,
  Role,
  RoleInput,
  RoleWithPermissions,
  UserWithRoles,
} from "./types.js";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; fields?: Record<string, string> } }
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "INTERNAL",
      payload?.error?.message ?? "Request failed",
      payload?.error?.fields,
    );
  }

  return payload as T;
}

function json(body: unknown): RequestInit {
  return { body: JSON.stringify(body) };
}

export const api = {
  me: () => request<Me>("/api/auth/me"),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),

  listProjects: () => request<Project[]>("/api/projects"),
  createProject: (input: ProjectInput) =>
    request<Project>("/api/projects", { method: "POST", ...json(input) }),
  updateProject: (id: number, input: Partial<ProjectInput>) =>
    request<Project>("/api/projects/" + id, { method: "PATCH", ...json(input) }),
  deleteProject: (id: number) =>
    request<void>("/api/projects/" + id, { method: "DELETE" }),

  listUsers: (search?: string) =>
    request<UserWithRoles[]>(
      "/api/admin/users" + (search ? "?search=" + encodeURIComponent(search) : ""),
    ),
  setUserRoles: (id: number, roleIds: number[]) =>
    request<Role[]>(`/api/admin/users/${id}/roles`, {
      method: "PUT",
      ...json({ roleIds }),
    }),

  listRoles: () => request<RoleWithPermissions[]>("/api/admin/roles"),
  createRole: (input: RoleInput) =>
    request<RoleWithPermissions>("/api/admin/roles", { method: "POST", ...json(input) }),
  updateRole: (id: number, input: { name?: string; description?: string }) =>
    request<RoleWithPermissions>("/api/admin/roles/" + id, {
      method: "PATCH",
      ...json(input),
    }),
  deleteRole: (id: number) => request<void>("/api/admin/roles/" + id, { method: "DELETE" }),
  setRolePermissions: (id: number, permissionIds: number[]) =>
    request<RoleWithPermissions>(`/api/admin/roles/${id}/permissions`, {
      method: "PUT",
      ...json({ permissionIds }),
    }),

  listPermissions: () => request<PermissionWithUsage[]>("/api/admin/permissions"),
  createPermission: (input: PermissionInput) =>
    request<PermissionWithUsage>("/api/admin/permissions", {
      method: "POST",
      ...json(input),
    }),
  updatePermission: (id: number, input: Partial<PermissionInput>) =>
    request<PermissionWithUsage>("/api/admin/permissions/" + id, {
      method: "PATCH",
      ...json(input),
    }),
  deletePermission: (id: number) =>
    request<void>("/api/admin/permissions/" + id, { method: "DELETE" }),
};
