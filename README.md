# RBAC Playground

A small React + Node.js application that signs users in through an externally hosted **Casdoor** instance and demonstrates application-managed **role-based access control** end to end.

- Casdoor OpenID Connect login (authorization code + PKCE)
- Local SQLite database: users, roles, permissions, assignments, sessions, projects
- Admin console for users, roles, permissions, and role assignment
- Permission-gated project CRUD enforced by the API and reflected in the UI
- Single-container deployment with a persistent volume and health check
- Server-side sessions with immediate role changes and last-administrator protection

## Stack

| Layer      | Choice                                                            |
| ---------- | ----------------------------------------------------------------- |
| Client     | React 19, Vite, React Router, TanStack Query, Tailwind CSS, Radix |
| Server     | Node.js 22, Express 5, TypeScript                                 |
| Database   | SQLite via better-sqlite3 (WAL, foreign keys, SQL migrations)     |
| Identity   | Casdoor OIDC (`openid profile email`), JWKS-validated ID tokens   |
| Deployment | One container, named volume at `/data`, non-root user             |

## How access is evaluated

A user's effective permissions are the union of the permissions granted by all roles assigned to them. The built-in `administrator` role short-circuits every check, including permissions created later.

The API resolves roles and permissions on **every request**, so a grant or revocation applies to the user's next call without a new login. The client only uses `/api/auth/me` to hide or disable controls; it is never the enforcement point.

### Seeded catalog

A fresh database is seeded once. Later administrator edits are never overwritten on restart.

| Role            | Permissions                                                                   | Notes                              |
| --------------- | ----------------------------------------------------------------------------- | ---------------------------------- |
| `viewer`        | `projects:read`                                                               | Read-only project access           |
| `editor`        | `projects:read`, `projects:create`, `projects:update`                         | Cannot delete                      |
| `administrator` | All permissions, including `admin:access`, and future permissions by wildcard | Built-in; cannot be edited/deleted |

| Permission        | Used by                                   |
| ----------------- | ----------------------------------------- |
| `projects:read`   | `GET /api/projects`                       |
| `projects:create` | `POST /api/projects`                      |
| `projects:update` | `PATCH /api/projects/:id`                 |
| `projects:delete` | `DELETE /api/projects/:id`                |
| `admin:access`    | Entire `/api/admin/*` console and its UI  |

### Bootstrap and recovery

- Emails in `BOOTSTRAP_ADMIN_EMAILS` receive the administrator role on every login.
- If that list is empty and no administrator exists, the first user to sign in becomes an administrator.
- Later users receive no roles automatically.
- The last administrator assignment cannot be removed, and the built-in role cannot be renamed, edited, or deleted.
- **Lockout recovery:** set `BOOTSTRAP_ADMIN_EMAILS` to your email, restart the app, and sign in again. Your existing account is granted the administrator role at login.

## Project structure

```
.
├── server/                 Express API, SQLite, OIDC, RBAC, tests
│   └── src/
│       ├── auth/           Casdoor discovery, PKCE, callback
│       ├── db/             Connection, migrations, seed catalog
│       ├── rbac/           Users, roles, permissions, authorization
│       ├── routes/         Auth, admin, projects API
│       └── app.ts          Express composition, health, static serving
├── web/                    React SPA and component tests
│   └── src/
│       ├── pages/          Login, projects, admin console
│       ├── components/     Shell, dialogs, forms, gates
│       └── lib/            API client, auth state, theme, types
├── Dockerfile              Multi-stage production image
├── docker-compose.yml      Single service + named SQLite volume
└── .env.example            Every supported environment variable
```

## Casdoor setup

Create an application in your existing Casdoor instance:

1. Add an application (for example `rbac-playground`) and copy its **Client ID** and **Client secret**.
2. Register the redirect URL exactly:
   - Local development: `http://localhost:5173/api/auth/callback`
   - Production: `https://<public-host>/api/auth/callback`
3. Enable scopes `openid profile email` and allow the authorization-code flow.
4. Set `CASDOOR_URL` to the public issuer root of Casdoor, for example `https://casdoor.example.com`. The app reads `/.well-known/openid-configuration` from there.
5. Ensure Casdoor returns an `email` claim, directly or through its userinfo endpoint. Sign-in is refused without one.

The redirect URI is always derived from `APP_BASE_URL`, so both values must describe the same public origin. Casdoor must stay reachable by the browser for the redirect; the server also needs access for discovery, the token exchange, and JWKS.

## Environment

| Variable                | Required | Description                                                          |
| ----------------------- | -------- | -------------------------------------------------------------------- |
| `CASDOOR_URL`           | yes      | Casdoor issuer root, no trailing slash or path                       |
| `CASDOOR_CLIENT_ID`     | yes      | Casdoor application client id                                        |
| `CASDOOR_CLIENT_SECRET` | yes      | Casdoor application client secret                                    |
| `APP_BASE_URL`          | yes      | Public origin of this app, no path; drives callback/cookies/origin   |
| `SESSION_SECRET`        | yes      | At least 32 characters; signs login transactions                     |
| `BOOTSTRAP_ADMIN_EMAILS`| no       | Comma-separated emails, case-insensitive; empty enables first-user rule |
| `PORT`                  | no       | API port, default `3000`                                             |
| `DATABASE_PATH`         | no       | SQLite file, default `./data/app.db`; relative to the server process cwd |
| `SESSION_TTL_HOURS`     | no       | Session lifetime, default `168` (7 days)                             |
| `APP_PORT`              | compose  | Host port published by `docker-compose.yml`, default `3000`          |

Startup validates required values and exits with an error naming any invalid variable. Secret values are never printed.

## Local development

```bash
npm install
cp .env.example .env
# edit .env with your Casdoor values, APP_BASE_URL=http://localhost:5173
npm run dev
```

- Web client: `http://localhost:5173`
- API: `http://localhost:3000` (Vite proxies `/api` to it)
- SQLite file: `server/data/app.db` with `npm run dev` (the server workspace is the cwd). `npm start` from the repository root uses `./data/app.db`. Set an absolute `DATABASE_PATH` in `.env` to keep one location.

Use the Vite URL for browsing. The development callback is `http://localhost:5173/api/auth/callback`, which the proxy forwards to Express.

Production build and local API server:

```bash
npm run build
npm start
```

## Using the playground

### Admin console

- **Users** — search provisioned accounts, inspect their roles and last sign-in, and assign or remove roles.
- **Roles** — create, rename, describe, and delete roles; choose their permission grants. The built-in administrator role is read-only.
- **Permissions** — create, edit, and delete namespaced keys. Deleting a key removes it from every role and will deny endpoints that require it.
- Every mutation is server-validated, destructive actions require confirmation, and changes apply on the affected user's next request.

### Demo walkthrough

1. Sign in with the first account. With an empty bootstrap list it becomes an administrator.
2. Open **Projects** and create a project. Because the administrator bypasses checks, every action is available.
3. Sign out and sign in with a second Casdoor account. It starts with no roles: the projects page reports that read access is required.
4. As the administrator, open **Users** and assign `viewer` to the second account. The second session can now read projects but sees read-only controls.
5. Assign `editor` instead. Create and edit become available; delete remains unavailable.
6. Assign `administrator` to test the console, then remove it. The last administrator cannot be removed.
7. Sign out. The server session is deleted; replaying the old cookie returns 401.

## Tests

```bash
npm test          # server (Vitest + supertest) and client (Vitest + Testing Library)
npm run typecheck
npm run build
```

Server tests use an in-memory database and an injected fake OIDC provider, so they do not require a live Casdoor. They cover configuration validation, migrations and seeding, permission evaluation, bootstrap rules, session expiry/rotation, OIDC callback failures, every admin API branch, and project permissions. Client tests cover auth routing, permission gates, viewer restrictions, role editing, server-error display, and query refresh after mutations.

## Production deployment

### Docker Compose

```bash
cp .env.example .env
# set CASDOOR_* and APP_BASE_URL=https://<public-host>
docker compose up -d --build
docker compose ps
curl -f https://<public-host>/healthz
```

`docker-compose.yml`:

- runs one non-root container on port `3000`
- mounts the named volume `rbac-data` at `/data`
- forces `DATABASE_PATH=/data/app.db` and `PORT=3000`
- publishes `${APP_PORT:-3000}` and health-checks `/healthz`

If your Docker installation ships the standalone Compose binary instead of the plugin, substitute `docker-compose` for `docker compose` in the commands below.

Register `https://<public-host>/api/auth/callback` in Casdoor. The container does **not** include Casdoor or its database.

Image build without Compose:

```bash
docker build -t rbac-simulation:latest .
docker run -d --name rbac -p 3000:3000 --env-file .env \
  -e DATABASE_PATH=/data/app.db -v rbac-data:/data rbac-simulation:latest
```

### Playground / reverse proxy

Put the container behind the playground's TLS-terminating proxy and forward `Host`, `X-Forwarded-Proto`, and `X-Forwarded-For`. The app trusts one proxy hop and derives callback URLs, secure cookies, and Origin checks from `APP_BASE_URL`, so HTTPS works even though the container listens on HTTP.

- `APP_BASE_URL=https://...` makes the session and transaction cookies `Secure`.
- The Casdoor redirect URI must use the same public origin.
- Only the app port needs to be exposed; Casdoor must be reachable from the browser and from the container.

### Data, backup, and upgrade

The SQLite database lives in the named volume. Stop the app before taking a filesystem-level backup:

```bash
docker compose stop app
docker volume ls | grep rbac-data
docker run --rm -v rbac-simulation_rbac-data:/data -v "$PWD":/backup \
  alpine tar czf /backup/rbac-backup.tgz -C /data .
docker compose start app
```

Replace the volume name if Compose prefixed it differently. Restore by stopping the app, extracting the archive into the volume, and starting again.

Upgrades are additive: migrations run at startup and are idempotent. Back up first, deploy the new image, and watch `docker compose ps` plus `/healthz`. Roll back by redeploying the previous image tag; the database is not rewritten by the current schema.

## Security notes

- Authorization-code flow with PKCE S256, random `state` and `nonce`, and a signed 10-minute transaction cookie.
- ID tokens are validated with Casdoor's JWKS (issuer, audience, nonce); claims come from the validated token, with userinfo only as an email fallback.
- Sessions are opaque 256-bit ids stored server-side in SQLite. The cookie is HTTP-only, `SameSite=Lax`, and `Secure` whenever `APP_BASE_URL` is HTTPS. Login rotates the session id.
- Mutations require a same-origin `Origin` header (when present) and a JSON content type; combined with `SameSite=Lax` this resists cross-site request forgery.
- `returnTo` accepts only same-origin absolute paths; external targets fall back to `/projects`.
- Casdoor roles and permissions are not trusted or synchronized; authorization data lives only in this database.
- Secrets are read from the environment, never returned by the API, and redacted from logs.
- Responses carry helmet's security headers, including CSP and frame protections.

## API overview

| Method | Path                                | Permission          |
| ------ | ----------------------------------- | ------------------- |
| GET    | `/api/auth/login?returnTo=`         | public              |
| GET    | `/api/auth/callback`                | public              |
| GET    | `/api/auth/me`                      | authenticated       |
| POST   | `/api/auth/logout`                  | public (clears)     |
| GET    | `/api/projects`                     | `projects:read`     |
| POST   | `/api/projects`                     | `projects:create`   |
| PATCH  | `/api/projects/:id`                 | `projects:update`   |
| DELETE | `/api/projects/:id`                 | `projects:delete`   |
| GET    | `/api/admin/users`                  | `admin:access`      |
| PUT    | `/api/admin/users/:id/roles`        | `admin:access`      |
| GET/POST | `/api/admin/roles`                | `admin:access`      |
| PATCH/DELETE | `/api/admin/roles/:id`        | `admin:access`      |
| PUT    | `/api/admin/roles/:id/permissions`  | `admin:access`      |
| GET/POST | `/api/admin/permissions`          | `admin:access`      |
| PATCH/DELETE | `/api/admin/permissions/:id`  | `admin:access`      |
| GET    | `/healthz`                          | public              |

Errors use `{ "error": { "code", "message", "fields?" } }` with codes `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `CONFLICT`, and `INTERNAL`.

## Troubleshooting

| Symptom | Likely cause | Fix |
| ------- | ------------ | --- |
| Casdoor shows `redirect_uri` mismatch | Registered callback differs from `APP_BASE_URL/api/auth/callback` | Register the exact URI, including scheme, host, and port |
| `Your sign-in attempt expired` | Login took longer than 10 minutes, cookies blocked, or app URL changed mid-flow | Restart sign-in and verify cookies are enabled |
| `Casdoor did not share an email address` | IdP token/userinfo has no email | Map an email in Casdoor or expose it through the app's scopes |
| `Casdoor is unreachable` | Server cannot reach `CASDOOR_URL` or discovery is malformed | Check container DNS/egress and `/.well-known/openid-configuration` |
| Login loops or `/api/auth/me` stays 401 | `APP_BASE_URL` scheme/host differs from the browser origin, so cookies are set for another host or marked Secure over HTTP | Make `APP_BASE_URL` exactly the public origin |
| Admin console returns 403 | Account lacks `admin:access` | Grant the administrator role or use bootstrap recovery |
| Container exits naming an environment variable | Required configuration missing | Fill `.env`; startup lists every invalid variable |
| SQLite cannot open after mounting a host directory | Bind mount permissions do not allow uid 1000 | Use the named volume, or `chown -R 1000:1000` the host directory |
| `docker compose up` says `.env` missing | Compose requires the env file | `cp .env.example .env` and fill it |

### run on playdev

```bash
docker rm -f rbac
docker build --no-cache -t rbac-simulation .

# APP_BASE_URL in .env must be the exact PWD URL, no trailing slash
docker run -d --name rbac -p 3000:3000 \
  --env-file .env \
  -e DATABASE_PATH=/data/app.db \
  -v rbac-data:/data \
  rbac-simulation
```

http://localhost:5173/api/auth/callback
https://dacgrg7ggvhh843dnh5g-dc6v5a0retc2cj1ohuhg-3000.labs.playdev.online/api/auth/callback