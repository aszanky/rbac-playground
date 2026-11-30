# Spec Delta

## Purpose

Packages the application for a playground server as one container with a persistent local database and environment-driven integration with an externally hosted Casdoor instance.

## ADDED Requirements

### Requirement: Single-origin serving
The production container SHALL serve the built web client and the API from one origin and port, and SHALL return the client application for unknown non-API paths so deep links survive a reload.

#### Scenario: Deep link reload
- **WHEN** a signed-in user reloads the browser on an admin or projects URL
- **THEN** the client application loads and resolves the route instead of returning a server error

#### Scenario: API path is not treated as a page
- **WHEN** a request targets an unknown API path
- **THEN** the server responds with a JSON 404 rather than the client application

### Requirement: Persistent local storage
The system SHALL store all application data in a SQLite database at a configurable path, apply schema migrations at startup, and keep data across restarts and image upgrades.

#### Scenario: Restart preserves data
- **WHEN** the container restarts with the same mounted database path
- **THEN** users, roles, permissions, assignments, sessions, and projects are preserved

#### Scenario: Idempotent startup
- **WHEN** the application starts against an already migrated database
- **THEN** migrations complete without error or data loss and the application serves requests

### Requirement: Environment configuration
The system SHALL read Casdoor issuer URL, client identifier, client secret, public application URL, session secret, bootstrap administrator emails, port, and database path from environment variables, and SHALL fail at startup with an actionable message when a required value is missing or invalid.

#### Scenario: Missing required configuration
- **WHEN** the container starts without a required Casdoor client secret
- **THEN** startup fails with an error naming the missing variable

#### Scenario: Secrets are not logged
- **WHEN** the application starts or handles authentication
- **THEN** the client secret and session secret never appear in logs or API responses

### Requirement: Health check
The system SHALL expose an unauthenticated health endpoint that reports whether the application and its database are usable.

#### Scenario: Healthy instance
- **WHEN** the health endpoint is requested while the database is reachable
- **THEN** the server responds with 200 and a success status

#### Scenario: Unusable database
- **WHEN** the health endpoint is requested and the database cannot be queried
- **THEN** the server responds with 503 and reports the failure

### Requirement: Reverse-proxy-safe authentication
The system SHALL build the Casdoor callback URL from the configured public application URL and SHALL honor forwarded protocol information so login works behind the playground's TLS-terminating proxy without mixed-content or cookie failures.

#### Scenario: HTTPS public URL
- **WHEN** the public application URL is HTTPS behind a proxy
- **THEN** the callback URL uses that public HTTPS URL and the session cookie is marked secure

#### Scenario: Callback mismatch
- **WHEN** the callback URL does not match the Casdoor application's registered redirect URI
- **THEN** Casdoor returns an error and the application shows a sign-in error without creating a session

### Requirement: Playground deployment bundle
The repository SHALL include a container build and a compose example that runs the application with a named volume for the database and a documented Casdoor redirect URI, using a non-root runtime user.

#### Scenario: Start the stack
- **WHEN** an operator supplies the environment file and runs the provided compose command
- **THEN** the application starts, becomes healthy, and serves the sign-in page on the configured port

#### Scenario: Container user
- **WHEN** the application container runs
- **THEN** its processes run as a non-root user and can write the database volume
