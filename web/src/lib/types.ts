export interface User {
  id: number;
  email: string;
  name: string;
  avatarUrl: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: number;
  name: string;
  description: string;
  isBuiltin: boolean;
}

export interface Permission {
  id: number;
  key: string;
  description: string;
}

export interface RoleWithPermissions extends Role {
  permissions: Permission[];
  userCount: number;
}

export interface PermissionWithUsage extends Permission {
  roleCount: number;
}

export interface UserWithRoles extends User {
  roles: Role[];
}

export interface Project {
  id: number;
  name: string;
  description: string;
  createdBy: number;
  creatorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface Me {
  user: User;
  roles: Role[];
  permissions: string[];
  isAdmin: boolean;
}

export interface RoleInput {
  name: string;
  description: string;
  permissionIds: number[];
}

export interface PermissionInput {
  key: string;
  description: string;
}

export interface ProjectInput {
  name: string;
  description: string;
}
