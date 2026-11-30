import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { adminMe, administratorRole, catalog, viewerRole } from "./test/fixtures.js";
import { renderApp } from "./test/render.js";

const baseRoutes = [
  { path: "/api/admin/roles", respond: () => ({ body: [administratorRole, viewerRole] }) },
  { path: "/api/admin/permissions", respond: () => ({ body: catalog }) },
];

describe("admin roles page", () => {
  it("presents the built-in administrator role as read-only", async () => {
    renderApp({ route: "/admin/roles", me: adminMe, routes: baseRoutes });

    expect((await screen.findAllByText("Read-only access to projects")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Built-in").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Read-only").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Delete administrator" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Delete viewer" }).length).toBeGreaterThan(0);
  });

  it("shows a duplicate-name conflict inside the dialog", async () => {
    const user = userEvent.setup();
    renderApp({
      route: "/admin/roles",
      me: adminMe,
      routes: [
        ...baseRoutes,
        {
          method: "POST",
          path: "/api/admin/roles",
          respond: () => ({
            status: 409,
            body: {
              error: { code: "CONFLICT", message: "A role with that name already exists" },
            },
          }),
        },
      ],
    });

    await user.click(await screen.findByRole("button", { name: "New role" }));
    await user.type(screen.getByLabelText("Name"), "viewer");
    await user.click(screen.getByRole("button", { name: "Create role" }));

    expect(await screen.findByText("A role with that name already exists")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("refreshes role data after a successful mutation", async () => {
    const user = userEvent.setup();
    const created = { ...viewerRole, id: 9, name: "reviewer", description: "" };
    const { calls } = renderApp({
      route: "/admin/roles",
      me: adminMe,
      routes: [
        ...baseRoutes,
        {
          method: "POST",
          path: "/api/admin/roles",
          respond: () => ({ status: 201, body: created }),
        },
      ],
    });

    await user.click(await screen.findByRole("button", { name: "New role" }));
    await user.type(screen.getByLabelText("Name"), "reviewer");
    await user.click(screen.getByRole("button", { name: "Create role" }));

    await waitFor(() => {
      const roleFetches = calls.filter(
        (call) => call.method === "GET" && call.path === "/api/admin/roles",
      );
      expect(roleFetches.length).toBeGreaterThanOrEqual(2);
    });
  });
});
