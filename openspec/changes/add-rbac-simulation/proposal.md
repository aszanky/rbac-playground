# Proposal

## Why

There is no runnable example that demonstrates how role-based access control works end to end against a real identity provider. A small, self-contained RBAC simulation lets us log in through an existing Casdoor instance, manage roles and permissions locally, and observe enforcement in both the API and the UI. It must deploy as a single container with persistent local storage so it can be hosted on a playground server.

## What Changes

- Add a React single-page app and a Node.js API in one repository, with the API serving the built web assets in production.
- Add Casdoor OpenID Connect login (authorization-code flow) against an externally hosted Casdoor instance, configured through environment variables. No Casdoor deployment is bundled.
- Add app-local RBAC storage in SQLite: users provisioned from Casdoor, roles, permissions, user-role assignments, and role-permission assignments.
- Add an admin console for managing roles, permissions, and user-role assignments.
- Add permission-gated demo resources (projects) whose CRUD actions require specific permissions, enforcing authorization on the server and reflecting it in the UI.
- Add session management with server-side sessions, logout, and safe handling of the Casdoor callback.
- Add a container build and compose setup that persists the SQLite database on a volume and exposes a health endpoint.

## Capabilities

### New Capabilities

- `authentication`: Casdoor OIDC login, callback handling, user provisioning on first login, session lifecycle, and logout.
- `access-control`: RBAC data model and evaluation rules, including roles, permissions, assignments, built-in admin role, and server-side enforcement.
- `admin-console`: Screens for listing users and managing roles, permissions, and assignments.
- `demo-resources`: Permission-gated project records used to demonstrate allowed and denied actions.
- `deployment`: Container packaging, persistent local database, environment configuration, health check, and reverse-proxy-safe callback behavior.

### Modified Capabilities

None; this is a greenfield project with no existing specs.

## Impact

- New repository structure: `web/` (Vite + React), `server/` (Node.js API), shared root tooling, `Dockerfile`, `docker-compose.yml`, `.env.example`.
- New runtime dependencies: web framework, SQLite driver, OIDC client, session/cookie handling, validation.
- New external dependency: an already hosted Casdoor application with a configured redirect URI and client credentials.
- New operational configuration: Casdoor URL/client credentials, public app URL, session secret, admin bootstrap emails, and database path.
- No existing code or users are affected.
