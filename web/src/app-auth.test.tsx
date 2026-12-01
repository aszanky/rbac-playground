import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

  it("returns to the login page after signing out", async () => {
    const user = userEvent.setup();
    let signedIn = true;

    renderApp({
      route: "/projects",
      me: adminMe,
      routes: [
        {
          path: "/api/auth/me",
          respond: () =>
            signedIn
              ? { body: adminMe }
              : {
                  status: 401,
                  body: { error: { code: "UNAUTHENTICATED", message: "Authentication required" } },
                },
        },
        { path: "/api/projects", respond: () => ({ body: [] }) },
        {
          method: "POST",
          path: "/api/auth/logout",
          respond: () => {
            signedIn = false;
            return { status: 204 };
          },
        },
      ],
    });

    expect(await screen.findByRole("heading", { name: "Projects" })).toBeInTheDocument();
    const signOutButtons = await screen.findAllByRole("button", { name: "Sign out" });
    await user.click(signOutButtons[0]);

    expect(await screen.findByText("Sign in to the playground")).toBeInTheDocument();
  });
});
