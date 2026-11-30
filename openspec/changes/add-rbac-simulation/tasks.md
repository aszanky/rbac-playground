# Tasks

## 1. Foundation

- [x] 1.1 Initialize the npm workspace with `server/` (Express 5 + TypeScript) and `web/` (Vite + React 19 + TypeScript), plus root dev/build/test scripts; verify `npm install` and `npm run build` succeed from a clean checkout.
- [x] 1.2 Add environment configuration with startup validation for `CASDOOR_URL`, `CASDOOR_CLIENT_ID`, `CASDOOR_CLIENT_SECRET`, `APP_BASE_URL`, `SESSION_SECRET`, `BOOTSTRAP_ADMIN_EMAILS`, `PORT`, and `DATABASE_PATH`; verify tests cover every missing variable, invalid URL, short secret, and that secret values never appear in the error output.
- [x] 1.3 Implement the SQLite connection (WAL, foreign keys, busy timeout) and a transactional migration runner using `PRAGMA user_version`; create the users, roles, permissions, user_roles, role_permissions, sessions, and projects tables; verify migration tests pass and a second run is a no-op.
- [x] 1.4 Implement the seed catalog (`projects:read|create|update|delete`, `admin:access`; viewer, editor, administrator roles) using conflict-safe inserts; verify a fresh database seeds the expected rows, an edited role survives a reseed, and no rows are duplicated.
- [x] 1.5 Create the Express application skeleton with JSON parsing, helmet, structured error responses, static serving with SPA fallback, and `GET /healthz`; verify supertest checks 200 with a live database, 503 with an unusable one, and JSON 404 for unknown API paths.
- [x] 1.6 Add a redacting logger and the shared API error helpers (`UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`); verify unit tests show cookies, authorization codes, tokens, and secrets are redacted and each helper produces the documented shape.

## 2. RBAC Core

- [x] 2.1 Implement repositories for users, roles, permissions, user-role assignments, and role-permission assignments, including case-insensitive uniqueness and cascading deletes; verify database tests cover duplicate names/keys, cascade behavior, and transactional assignment updates.
- [x] 2.2 Implement effective-permission evaluation and `can(user, permission)` with the built-in administrator wildcard; verify tests cover the union of multiple roles, a user with no roles, an unknown permission, and administrator bypass.
- [x] 2.3 Implement login-time user provisioning with bootstrap administration (configured emails, first user when the list is empty and no administrator exists, no grant for later users); verify tests for each branch and for preserving existing assignments on returning login.
- [x] 2.4 Implement the server-side session store (create, lookup, hourly sliding refresh, expiry cleanup, delete) and cookie helpers with HTTP-only, SameSite=Lax, and `APP_BASE_URL`-derived Secure; verify tests for expiry, logout invalidation, session-id rotation on login, and cookie flags for HTTP and HTTPS base URLs.
- [x] 2.5 Add the same-origin mutation guard (Origin comparison plus JSON content type) and `requireAuth` / `requirePermission` middleware; verify supertest requests from a foreign origin are rejected, same-origin mutations pass, unauthenticated calls return 401, and missing permissions return 403.
- [x] 2.6 Implement the last-administrator guard and built-in role protection in the RBAC service; verify tests reject deleting/editing the administrator role and removing the final administrator assignment without side effects.
- [x] 2.7 Document the RBAC model, seeded roles, bootstrap rules, and administrator recovery in `README.md`; verify the documented recovery steps match the environment variables used by the code and the seeded catalog test.

## 3. Authentication

- [x] 3.1 Implement the Casdoor OIDC module (lazy discovery, PKCE, state/nonce, signed short-lived transaction cookie, callback exchange, claim mapping with userinfo fallback) behind an injectable provider interface; verify unit tests with a fake provider cover success, unknown state, provider error, missing email, and a non-same-origin `returnTo`.
- [x] 3.2 Add `GET /api/auth/login`, `GET /api/auth/callback`, `GET /api/auth/me`, and `POST /api/auth/logout`; verify supertest with the fake provider covers the full login redirect, callback session creation, profile refresh, 401 responses, post-login redirect, and logout.
- [x] 3.3 Build the login page, auth provider, protected routing, session restoration, and sign-out control with the sidebar application shell and light/dark theme; verify component tests cover unauthenticated redirects, permission restoration from `/api/auth/me`, and hidden admin navigation; confirm in a browser that the sign-in button redirects to Casdoor with the configured client id and callback.
- [x] 3.4 Add the authentication section to `README.md` (Casdoor application settings, redirect URI, scopes, environment values, troubleshooting sign-in errors); verify every documented value matches `.env.example` and the code's startup validation.

## 4. Admin Console

- [x] 4.1 Implement the admin guard and the users listing/search endpoint returning roles and last sign-in time; verify supertest covers 401, 403, unfiltered listing, matching search, and an empty result.
- [x] 4.2 Implement role CRUD and permission-grant updates with conflict handling and built-in role protection; verify tests cover create, duplicate name, rename, deletion cascade, grant replacement, and locked administrator edits.
- [x] 4.3 Implement permission CRUD with key/description validation and duplicate rejection; verify tests cover create, duplicate key ignoring case, update, deletion removal from roles, and validation failures.
- [x] 4.4 Implement user role assignment with immediate effect and last-administrator protection; verify tests show a newly granted permission works on the next request and a revoked one fails on the next request.
- [x] 4.5 Build the admin users view with search, role assignment dialog, loading/empty/error states, and access-denied handling; verify a component test covers role editing and error display, then exercise the view in the browser against seeded users.
- [x] 4.6 Build the roles and permissions views with permission checkboxes, built-in role lock, validation errors, confirmation dialogs, and mutation feedback; verify component tests cover the locked role, duplicate submission error, and cache refresh after mutation; confirm the flows in the browser.
- [x] 4.7 Add an admin console section to `README.md` describing console capabilities and permission management; verify every permission key and role name mentioned exists in the seed catalog test.

## 5. Demo Resources

- [x] 5.1 Implement the projects API (list, create, update, delete) with `projects:read|create|update|delete` enforcement, input validation, creator attribution, and 404/403 responses; verify supertest covers each allowed and denied operation plus invalid names and descriptions.
- [x] 5.2 Build the projects page with responsive list, create/edit dialogs, delete confirmation, empty state, permission-aware controls, and denial feedback; verify component tests cover viewer restrictions and server denial display, then confirm viewer, editor, and administrator experiences in the browser.
- [x] 5.3 Document the demo project permissions and the viewer/editor/administrator walkthrough in `README.md`; verify the walkthrough matches the seeded grants and the API tests.

## 6. Deployment

- [x] 6.1 Create a multi-stage `Dockerfile` that builds the web app and server, prunes dev dependencies, serves the SPA and API from one port, runs as the non-root `node` user, and writes SQLite to `/data`; verify `docker build` succeeds, the container becomes healthy, a deep-link refresh returns the SPA, and unknown API paths return JSON 404.
- [x] 6.2 Create `docker-compose.yml` and a complete `.env.example` with the named database volume, health check, restart policy, and port mapping; verify `docker compose up -d` reaches healthy, a controlled restart preserves seeded data and users, and the running process is non-root.
- [x] 6.3 Verify reverse-proxy behavior: callback URL derivation from `APP_BASE_URL`, forwarded-proto handling, secure cookies under HTTPS, and Origin checks behind the proxy; verify the corresponding unit/integration tests and a simulated `X-Forwarded-Proto` request.
- [x] 6.4 Add production deployment documentation (Playground steps, Casdoor redirect URI, volume backup, image upgrade, rollback, and administrator lockout recovery); verify the documented compose command and health URL work as written against the built image.

## 7. Integration Verification

- [x] 7.1 Run the complete test suite and production build from a clean install; verify `npm test` and `npm run build` pass with no skipped suites relevant to RBAC or authentication.
- [x] 7.2 Exercise the deployed stack end to end against the configured Casdoor instance or an equivalent test provider: sign in, confirm seeded roles, create a project denied/allowed by role, change a role in the console, observe immediate effect, log out, and restart the container without losing data; record the observed results in the change summary.

## Workflow follow-up

- Archive the change after review and deployment verification are complete.
- Validate the archived specs and update any open questions with what was learned about the Casdoor instance.
