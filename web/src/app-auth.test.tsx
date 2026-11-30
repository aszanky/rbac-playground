import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { adminMe, viewerMe, viewerRole, administratorRole } from "./test/fixtures.js";
import { renderApp } from "./test/render.js";

describe("authentication routing", () => {
  it("redirects anonymous visitors to login with a safe return target", async () => {
    renderApp({ route: "/projects", me: null });
    const link = await screen.findByRole("link", { name: /Continue with Casdoor/i });
    expect(link).toHaveAttribute("href", "/api/auth/login?returnTo=%2Fprojects");
    expect(screen.getByText("Sign in to the playground")).toBeInTheDocument();
  });

  it("restores an administrator session and shows the admin navigation", async () => {
    renderApp({
      route: "/admin/users",
      me: adminMe,
      routes: [
        { path: "/api/admin/users", respond: () => ({ body: [] }) },
        {
          path: "/api/admin/roles",
          respond: () => ({ body: [administratorRole, viewerRole] }),
        },
      ],
    });
    expect(await screen.findByRole("heading", { name: "Users" })).toBeInTheDocument();
    expect((await screen.findAllByRole("link", { name: "Roles" })).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ada Admin").length).toBeGreaterThan(0);
  });

  it("shows access denied and hides admin navigation for non-administrators", async () => {
    renderApp({ route: "/admin/users", me: viewerMe });
    expect(await screen.findByText("Administrator access required")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Roles" })).not.toBeInTheDocument();
  });

  it("maps callback error codes to readable messages", async () => {
    renderApp({ route: "/login?error=email", me: null });
    expect(
      await screen.findByText("Casdoor did not share an email address, so sign-in was denied."),
    ).toBeInTheDocument();
  });
});
