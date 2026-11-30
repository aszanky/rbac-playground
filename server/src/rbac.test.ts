import { describe, expect, it } from "vitest";
import { ApiError } from "./errors.js";
import { can, getAuthorization } from "./rbac/authorization.js";
import { setUserRoles } from "./rbac/assignments.js";
import { provisionUser } from "./rbac/provision.js";
import { deleteRole, setRolePermissions, updateRole } from "./rbac/roles-write.js";
import { createUserWithRoles, createTestContext, roleId } from "./test/helpers.js";
import { findUserById } from "./rbac/users.js";

const NON_ADMIN_BOOTSTRAP = { BOOTSTRAP_ADMIN_EMAILS: "someone-else@example.com" };

describe("effective permissions", () => {
  it("unions multiple roles", () => {
    const context = createTestContext(NON_ADMIN_BOOTSTRAP);
    const user = createUserWithRoles(context.db, {
      email: "multi@example.com",
      roles: ["viewer", "editor"],
    });
    const authorization = getAuthorization(context.db, user.id);
    expect(authorization.isAdmin).toBe(false);
    expect(authorization.permissions).toEqual([
      "projects:create",
      "projects:read",
      "projects:update",
    ]);
  });

  it("gives no permissions to a user without roles", () => {
    const context = createTestContext(NON_ADMIN_BOOTSTRAP);
    const user = createUserWithRoles(context.db, { email: "none@example.com" });
    const authorization = getAuthorization(context.db, user.id);
    expect(authorization.permissions).toEqual([]);
    expect(can(authorization, "projects:read")).toBe(false);
  });

  it("lets the built-in administrator bypass explicit grants", () => {
    const context = createTestContext(NON_ADMIN_BOOTSTRAP);
    const user = createUserWithRoles(context.db, {
      email: "root@example.com",
      roles: ["administrator"],
    });
    const authorization = getAuthorization(context.db, user.id);
    expect(authorization.isAdmin).toBe(true);
    expect(can(authorization, "permission:not-created-yet")).toBe(true);
  });

  it("applies grants and revocations immediately", () => {
    const context = createTestContext(NON_ADMIN_BOOTSTRAP);
    const user = createUserWithRoles(context.db, { email: "change@example.com" });
    expect(can(getAuthorization(context.db, user.id), "projects:create")).toBe(false);

    setUserRoles(context.db, user.id, [roleId(context.db, "editor")]);
    expect(can(getAuthorization(context.db, user.id), "projects:create")).toBe(true);

    setUserRoles(context.db, user.id, []);
    expect(can(getAuthorization(context.db, user.id), "projects:create")).toBe(false);
  });
});

describe("bootstrap administration", () => {
  it("grants configured emails the administrator role", () => {
    const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "Boss@Example.com" });
    const user = provisionUser(
      context.db,
      { sub: "boss", email: "boss@example.com", name: "Boss" },
      context.config.bootstrapAdminEmails,
    );
    expect(getAuthorization(context.db, user.id).isAdmin).toBe(true);
  });

  it("makes the first user an administrator when the list is empty", () => {
    const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "" });
    const first = provisionUser(
      context.db,
      { sub: "first", email: "first@example.com", name: "First" },
      context.config.bootstrapAdminEmails,
    );
    const second = provisionUser(
      context.db,
      { sub: "second", email: "second@example.com", name: "Second" },
      context.config.bootstrapAdminEmails,
    );
    expect(getAuthorization(context.db, first.id).isAdmin).toBe(true);
    expect(getAuthorization(context.db, second.id).isAdmin).toBe(false);
  });

  it("preserves assignments and refreshes the profile on returning login", () => {
    const context = createTestContext(NON_ADMIN_BOOTSTRAP);
    const user = createUserWithRoles(context.db, {
      email: "return@example.com",
      sub: "returning-sub",
      roles: ["viewer"],
    });
    const updated = provisionUser(
      context.db,
      { sub: "returning-sub", email: "return@example.com", name: "New Name" },
      context.config.bootstrapAdminEmails,
    );
    expect(updated.id).toBe(user.id);
    expect(updated.name).toBe("New Name");
    expect(getAuthorization(context.db, user.id).roles.map((role) => role.name)).toEqual([
      "viewer",
    ]);
    expect(findUserById(context.db, user.id)?.casdoorSub).toBe("returning-sub");
  });
});

describe("administrator protection", () => {
  it("rejects removing the last administrator", () => {
    const context = createTestContext({ BOOTSTRAP_ADMIN_EMAILS: "" });
    const admin = provisionUser(
      context.db,
      { sub: "admin", email: "admin@example.com", name: "Admin" },
      context.config.bootstrapAdminEmails,
    );
    expect(() => setUserRoles(context.db, admin.id, [])).toThrowError(ApiError);
    expect(getAuthorization(context.db, admin.id).isAdmin).toBe(true);

    const second = provisionUser(
      context.db,
      { sub: "second", email: "second@example.com", name: "Second" },
      context.config.bootstrapAdminEmails,
    );
    setUserRoles(context.db, second.id, [roleId(context.db, "administrator")]);
    expect(() => setUserRoles(context.db, admin.id, [])).not.toThrow();
  });

  it("keeps the built-in role read-only", () => {
    const context = createTestContext();
    const adminRole = roleId(context.db, "administrator");
    expect(() => updateRole(context.db, adminRole, { name: "root" })).toThrowError(
      /read-only/,
    );
    expect(() => deleteRole(context.db, adminRole)).toThrowError(/cannot be deleted/);
    expect(() => setRolePermissions(context.db, adminRole, [])).toThrowError(/read-only/);
    expect(roleId(context.db, "administrator")).toBe(adminRole);
  });
});
