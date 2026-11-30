import { screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  adminMe,
  administratorRole,
  viewerRole,
  viewerUser,
} from "./test/fixtures.js";
import { renderApp } from "./test/render.js";

const editorRole = {
  id: 2,
  name: "editor",
  description: "Create and edit projects",
  isBuiltin: false,
  userCount: 1,
  permissions: [
    { id: 2, key: "projects:create", description: "Create projects" },
    { id: 4, key: "projects:read", description: "View projects" },
    { id: 5, key: "projects:update", description: "Edit projects" },
  ],
};

const baseRoutes = [
  { path: "/api/admin/users", respond: () => ({ body: [viewerUser] }) },
  {
    path: "/api/admin/roles",
    respond: () => ({ body: [administratorRole, editorRole, viewerRole] }),
  },
];

async function openRoleEditor(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: "Manage roles" }));
}

describe("admin users page", () => {
  it("edits a user's role assignment", async () => {
    const user = userEvent.setup();
    const { calls } = renderApp({
      route: "/admin/users",
      me: adminMe,
      routes: [
        ...baseRoutes,
        {
          method: "PUT",
          path: /^\/api\/admin\/users\/3\/roles$/,
          respond: () => ({ body: [editorRole] }),
        },
      ],
    });

    await openRoleEditor(user);
    await user.click(screen.getByRole("checkbox", { name: /viewer/ }));
    await user.click(screen.getByRole("checkbox", { name: /editor/ }));
    await user.click(screen.getByRole("button", { name: "Save roles" }));

    await waitFor(() => {
      const update = calls.find(
        (call) => call.method === "PUT" && call.path === "/api/admin/users/3/roles",
      );
      expect(update).toBeTruthy();
      expect(update?.body).toEqual({ roleIds: [2] });
    });
  });

  it("shows the server error when the last administrator cannot be removed", async () => {
    const user = userEvent.setup();
    renderApp({
      route: "/admin/users",
      me: adminMe,
      routes: [
        ...baseRoutes,
        {
          method: "PUT",
          path: /^\/api\/admin\/users\/3\/roles$/,
          respond: () => ({
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "The last administrator cannot be removed",
              },
            },
          }),
        },
      ],
    });

    await openRoleEditor(user);
    await user.click(screen.getByRole("button", { name: "Save roles" }));

    expect(
      await screen.findByText("The last administrator cannot be removed"),
    ).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
