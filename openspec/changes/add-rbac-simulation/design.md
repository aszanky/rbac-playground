# Design

## Context

Greenfield repository with no application code; only the OpenSpec scaffold exists. The application authenticates against a Casdoor instance hosted on another server, so the deployment must not include Casdoor or its database. The playground target favors a single container with a mounted SQLite file over a multi-service stack.

See `proposal.md` for motivation and `specs/` for the behavioral contract. This document records the technical choices that implement those requirements.

## Goals / Non-Goals

**Goals:**
- One deployable container serving the React SPA and the JSON API on a single port.
- App-local RBAC that is easy to inspect and demonstrate: users, roles, permissions, assignments.
- Auth flow that is safe to expose publicly: authorization code + PKCE, state/nonce validation, server-side sessions, CSRF-resistant cookies.
- Zero-Casdoor-deployment: only environment variables and one registered redirect URI.
- Readable codebase a reviewer can follow without an ORM or framework magic.

**Non-Goals:**
- Casdoor role/permission synchronization or Casdoor Management API usage.
- Multi-tenancy, organizations, or per-resource ACLs beyond the `projects` demo.
- Horizontal scaling, shared session store, or external cache.
- Password authentication, user self-registration, email delivery, or MFA.
- Casdoor single logout / back-channel logout.
- Automated backups or high availability for SQLite.

## Decisions

### Runtime and repository layout

- **Node.js 22 + TypeScript**, npm workspaces: `server/` (Express 5), `web/` (Vite + React 19), root scripts orchestrate dev/build/test.
- In production the server serves `web/dist` with SPA fallback for non-`/api` paths.
- *Alternatives:* separate client/server containers (extra proxy, more moving parts), Next.js (unneeded SSR/backend coupling for an authenticated SPA).

### Casdoor integration

- Use **OpenID Connect discovery** from `CASDOOR_URL/.well-known/openid-configuration`, direct token-endpoint calls, and `jose` for JWKS fetching and ID-token verification.
- Login endpoint starts an authorization-code flow with **PKCE S256** and a random `state`/`nonce`; the transaction (state, verifier, nonce, validated `returnTo`) is stored in a short-lived signed HTTP-only cookie rather than a table.
- Callback `/api/auth/callback` validates the transaction, exchanges the code, validates the ID token, then reads `sub`, `email`, `name`, and `picture` from the validated ID token (userinfo only as a fallback when email is absent from the token).
- **Lazy discovery**: OIDC metadata is fetched on first login and cached in memory; a Casdoor outage fails that login with a clear message but does not crash the process or fail the health check. Configuration values are still validated at startup.
- Casdoor application must register exactly `APP_BASE_URL + /api/auth/callback` and use scopes `openid profile email`.

### Session management

- Server-side sessions in SQLite: 32-byte random opaque id, `user_id`, `created_at`, `expires_at`. Cookie `rbac_session` is HTTP-only, `SameSite=Lax`, `Path=/`, and `Secure` when `APP_BASE_URL` is HTTPS.
- Fixed 7-day lifetime with sliding refresh on authenticated use (one update per request, throttled to once per hour to avoid write amplification).
- Login always issues a new session id and deletes any presented one (prevents session fixation). Logout deletes the row and clears the cookie.
- Expired rows are deleted lazily on lookup plus once per hour.
- CSRF: `SameSite=Lax` plus an `Origin` header check against `APP_BASE_URL` for state-changing `/api` requests and `Content-Type: application/json` requirement for JSON mutations. No CSRF token needed for this threat model.
- *Alternatives:* JWT cookie (no server-side revocation, role changes delayed), `express-session` with a SQLite store (wrapper adds little over a ~40-line session module).

### RBAC data model and evaluation

SQLite via **better-sqlite3** (synchronous, fast, no native async complexity), WAL mode, `foreign_keys=ON`, `busy_timeout=5000`. Migrations are numbered SQL files applied in a transaction using `PRAGMA user_version`; no ORM.

Tables:
- `users(id, casdoor_sub UNIQUE, email COLLATE NOCASE, name, avatar_url, last_login_at, created_at, updated_at)`
- `roles(id, name COLLATE NOCASE UNIQUE, description, is_builtin, created_at, updated_at)`
- `permissions(id, key COLLATE NOCASE UNIQUE, description, created_at, updated_at)`
- `user_roles(user_id, role_id)` composite PK, cascading FKs
- `role_permissions(role_id, permission_id)` composite PK, cascading FKs
- `sessions(id, user_id, created_at, last_seen_at, expires_at)`
- `projects(id, name, description, created_by, created_at, updated_at)`

Evaluation: a user's effective permissions are the union of permissions from all held roles. The built-in `administrator` role (`is_builtin=1`, name locked) short-circuits to **allow every permission** and cannot be deleted, renamed, or edited. Permission keys are namespaced strings (`projects:read`); seeded keys are `projects:read|create|update|delete` and `admin:access`, with seeded roles `viewer`, `editor`, and `administrator`. Seed rows use `INSERT ... ON CONFLICT DO NOTHING` so restarts never overwrite edits; `administrator` is seeded with `admin:access` only, and the wildcard behavior comes from `is_builtin`.

Bootstrap: `BOOTSTRAP_ADMIN_EMAILS` (comma-separated, compared case-insensitively) grants `administrator` at login. If the list is empty and the `user_roles` table holds no administrator, the user being provisioned becomes administrator. The check and grant execute inside one transaction.

API enforcement helpers: `requireAuth` (401), `requirePermission(key)` (403), `requireAdmin` (`admin:access`), all resolving fresh roles on every request so changes apply immediately. Effective permissions are also returned by `/api/auth/me` for UI gating only.

*Alternatives:* policy engine (Casbin/OPA) — overkill for five permissions; embedding Casdoor's own RBAC — user explicitly chose app-managed roles.

### API surface

- `GET /api/auth/login?returnTo=` → sets transaction cookie, 302 to Casdoor.
- `GET /api/auth/callback` → validates, provisions user, sets session cookie, 302 to `returnTo` or `/`.
- `GET /api/auth/me` → `{ user, roles, permissions }` or 401.
- `POST /api/auth/logout` → 204.
- `/api/admin/users` (GET), `/api/admin/users/:id/roles` (PUT), `/api/admin/roles` (GET/POST), `/api/admin/roles/:id` (PATCH/DELETE), `/api/admin/roles/:id/permissions` (PUT), `/api/admin/permissions` (GET/POST), `/api/admin/permissions/:id` (PATCH/DELETE).
- `/api/projects` (GET/POST), `/api/projects/:id` (PATCH/DELETE).
- Errors are `{ error: { code, message, fields? } }` with codes `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, `INTERNAL`.
- Validation with `zod`; field errors feed inline form messages. Inputs trimmed; role/permission uniqueness enforced case-insensitively by the database plus explicit conflict responses.
- `helmet` sets security headers; a small logger redacts cookies, authorization codes, tokens, and secrets. `/healthz` runs `SELECT 1` and is unauthenticated.

### Web application

- React 19 + TypeScript, **Vite**, **React Router** (SPA routes `/login`, `/`, `/projects`, `/admin/users`, `/admin/roles`, `/admin/permissions`), **TanStack Query** for API state, and a small typed `api()` client that throws structured errors.
- Tailwind CSS v4 with CSS variables for theme tokens, **Radix UI primitives** for dialog, select, dropdown, and tooltip, `lucide-react` icons, and `sonner` toasts. Components are local and minimal rather than a full design system.
- Visual direction: left sidebar shell with product mark, user chip, and permission-driven nav; content header, cards, tables with inline actions; login page centered card with a subtle gradient; system/light/dark theme toggle persisted in localStorage.
- `AuthProvider` loads `/api/auth/me`, exposes `user`, `roles`, `permissions`, `can(key)`, and renders a full-page loader during the initial fetch. `ProtectedRoute` redirects unauthenticated users to `/login?returnTo=`; `PermissionGate` hides/disables controls and explains missing access. The server remains the enforcement point.
- Admin console: tabbed Users / Roles / Permissions. Users table supports search and a role-editing dialog. Roles page shows permission grants as checkboxes and locks the built-in role. Permissions page uses a key/description dialog. Destructive actions use confirmation dialogs; mutations invalidate TanStack Query caches.
- Projects page: responsive table/cards, create/edit dialog, delete confirmation, empty state, and a read-only banner for viewers.

### Deployment

- Multi-stage `Dockerfile` on `node:22-bookworm-slim`: install → build web and compile server → production dependencies only. `better-sqlite3` uses prebuilt binaries on glibc; no build toolchain in the final image.
- Run as the non-root `node` user; `/data` created and owned by it (uid 1000). `DATABASE_PATH=/data/app.db` in the image.
- `docker-compose.yml`: single `app` service, `env_file: .env`, port `${PORT:-3000}:3000`, named volume `rbac-data:/data`, health check against `/healthz`, `restart: unless-stopped`.
- `APP_BASE_URL` is the single source of truth for the public URL, callback construction, secure-cookie decisions, and Origin checks. `trust proxy` is enabled so proxy headers do not break routing.
- `.env.example` documents every variable; startup validation lists all missing/invalid variables at once and exits non-zero.

## Risks / Trade-offs

- [Casdoor claim shape differences] → Use ID-token claims validated with `jose` against Casdoor's JWKS; fall back to userinfo only when email is missing, and log a redacted warning. Document the expected scopes.
- [Casdoor unreachable or misconfigured redirect URI] → Lazy discovery and a sign-in error page that names the configuration check; health stays green because only the database is probed.
- [Cookie Secure/redirect mismatch behind playground proxy] → Derive scheme from `APP_BASE_URL` instead of the request, validate it at startup, and verify login through the public HTTPS URL during smoke testing.
- [SQLite write contention] → WAL, busy timeout, single container, and infrequent writes (sessions touched hourly). Acceptable for playground scale.
- [Admin lockout] → Bootstrap admin env var, last-administrator protection, and a documented recovery path (set `BOOTSTRAP_ADMIN_EMAILS` and sign in).
- [XSS leading to session theft] → HTTP-only cookies, React escaping, helmet headers, no `dangerouslySetInnerHTML`.
- [Open redirect] → `returnTo` accepted only when it starts with a single `/`, resolves same-origin, and contains no scheme or host.
- [Large "administrator" bypass hiding bugs] → Server tests cover both administrator bypass and concrete permission denials.

## Migration Plan

Greenfield, no data migration.

1. Build and run locally against the real Casdoor instance; register `http://localhost:3000/api/auth/callback`.
2. Deploy the image with a named volume and set `APP_BASE_URL` to the public HTTPS origin; register `https://<public-host>/api/auth/callback` in Casdoor.
3. Verify health, login, role changes, and a container restart with the same volume.
4. Rollback: redeploy the previous image tag; the SQLite schema is additive and migrations are idempotent. Back up the volume before upgrades.

## Open Questions

- Which Casdoor version and claim set the existing instance returns (email vs. preferred_username) — resolve during implementation against the live provider; the fallback to userinfo covers both.
