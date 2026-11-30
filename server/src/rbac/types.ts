export interface UserRecord {
  id: number;
  casdoorSub: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoleRecord {
  id: number;
  name: string;
  description: string;
  isBuiltin: boolean;
}

export interface PermissionRecord {
  id: number;
  key: string;
  description: string;
}

export interface RoleWithPermissions extends RoleRecord {
  permissions: PermissionRecord[];
  userCount: number;
}

export interface PermissionWithUsage extends PermissionRecord {
  roleCount: number;
}

export interface AuthorizationSummary {
  isAdmin: boolean;
  roles: RoleRecord[];
  permissions: string[];
}

export interface UserWithRoles extends UserRecord {
  roles: RoleRecord[];
}

export interface UserIdentity {
  sub: string;
  email: string;
  name: string;
  avatarUrl?: string | null;
}
