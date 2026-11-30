import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PermissionGate } from "./components/PermissionGate.js";
import { adminMe, viewerMe } from "./test/fixtures.js";
import { renderWithAuth } from "./test/render.js";

describe("PermissionGate", () => {
  it("shows only controls the signed-in user can use", async () => {
    renderWithAuth(
      <div>
        <PermissionGate permission="projects:create">
          <span>create allowed</span>
        </PermissionGate>
        <PermissionGate permission="projects:read">
          <span>read allowed</span>
        </PermissionGate>
      </div>,
      { me: viewerMe },
    );
    expect(await screen.findByText("read allowed")).toBeInTheDocument();
    expect(screen.queryByText("create allowed")).not.toBeInTheDocument();
  });

  it("renders every gate for an administrator", async () => {
    renderWithAuth(
      <PermissionGate permission="anything:at-all">
        <span>admin allowed</span>
      </PermissionGate>,
      { me: adminMe },
    );
    expect(await screen.findByText("admin allowed")).toBeInTheDocument();
  });
});
