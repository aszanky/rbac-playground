import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { editorMe, noRoleMe, viewerMe } from "./test/fixtures.js";
import { renderApp } from "./test/render.js";

const project = {
  id: 1,
  name: "Apollo migration",
  description: "Move the reporting pipeline",
  createdBy: 1,
  creatorName: "Ada Admin",
  createdAt: "2026-01-01T10:00:00.000Z",
  updatedAt: "2026-01-02T10:00:00.000Z",
};

describe("projects page", () => {
  it("shows a read-only experience to viewers", async () => {
    renderApp({
      route: "/projects",
      me: viewerMe,
      routes: [{ path: "/api/projects", respond: () => ({ body: [project] }) }],
    });

    expect((await screen.findAllByText("Apollo migration")).length).toBeGreaterThan(0);
    expect(screen.getByText(/Read-only access/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New project" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit Apollo migration" })).not.toBeInTheDocument();
  });

  it("explains when read access is denied", async () => {
    renderApp({
      route: "/projects",
      me: noRoleMe,
      routes: [
        {
          path: "/api/projects",
          respond: () => ({
            status: 403,
            body: { error: { code: "FORBIDDEN", message: "Missing permission: projects:read" } },
          }),
        },
      ],
    });
    expect(await screen.findByText("Read access required")).toBeInTheDocument();
  });

  it("surfaces a server denial when the client allows an action", async () => {
    const user = userEvent.setup();
    renderApp({
      route: "/projects",
      me: editorMe,
      routes: [
        { path: "/api/projects", respond: () => ({ body: [] }) },
        {
          method: "POST",
          path: "/api/projects",
          respond: () => ({
            status: 403,
            body: { error: { code: "FORBIDDEN", message: "Missing permission: projects:create" } },
          }),
        },
      ],
    });

    await user.click(await screen.findByRole("button", { name: "New project" }));
    await user.type(screen.getByLabelText("Name"), "Blocked project");
    await user.click(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("Missing permission: projects:create")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
