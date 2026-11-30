# Spec Delta

## Purpose

Defines the application's role-based access control model and how permissions are evaluated on every protected request, independent of how users authenticated.

## ADDED Requirements

### Requirement: Roles and permissions model
The system SHALL model access with uniquely named permissions grouped into roles; a user MAY hold multiple roles, and effective permissions are the union of all permissions granted by those roles.

#### Scenario: Multiple roles combine
- **WHEN** a user holds both the viewer and editor roles
- **THEN** the effective permission set contains every permission granted by either role

#### Scenario: User without roles
- **WHEN** a signed-in user holds no roles
- **THEN** the effective permission set is empty and all permission-protected operations are denied

### Requirement: Built-in administrator role
The system SHALL provide a built-in administrator role that grants every permission, including permissions created later, and that cannot be deleted or stripped of its grants.

#### Scenario: Administrator bypasses explicit grants
- **WHEN** a user holding the administrator role requests an operation whose permission is not explicitly assigned to that role in storage
- **THEN** the operation is allowed

#### Scenario: Protected administrator role
- **WHEN** an administrator attempts to delete the administrator role or remove its permissions
- **THEN** the system rejects the change with a clear error

### Requirement: Bootstrap administrator
The system SHALL grant the administrator role at login to users whose email appears in the configured bootstrap list; when that list is empty and no administrator exists, the first successfully provisioned user SHALL become an administrator.

#### Scenario: Configured bootstrap email
- **WHEN** a user whose email matches the bootstrap list signs in
- **THEN** they receive the administrator role on that login

#### Scenario: First user with empty bootstrap list
- **WHEN** no user holds the administrator role and the bootstrap list is empty and a new user signs in
- **THEN** that user receives the administrator role

#### Scenario: Later user with empty bootstrap list
- **WHEN** an administrator already exists and a new user signs in with an empty bootstrap list
- **THEN** that user receives no roles automatically

### Requirement: Default role catalog
A newly initialized database SHALL seed the permissions `projects:read`, `projects:create`, `projects:update`, `projects:delete`, and `admin:access`, plus viewer, editor, and administrator roles with their documented grants.

#### Scenario: Fresh installation
- **WHEN** the application starts against an empty database
- **THEN** the seeded permissions and roles exist, viewer may only read projects, editor may read, create, and update projects, and only administrators hold administrator access

#### Scenario: Existing database
- **WHEN** the application restarts against an initialized database
- **THEN** seeding does not duplicate or overwrite administrator edits to roles and permissions

### Requirement: Server-side enforcement
Every permission-protected API operation SHALL require an authenticated session and the specific permission declared for that operation; the server MUST NOT rely on the client to enforce access.

#### Scenario: Missing permission
- **WHEN** an authenticated user without the `projects:create` permission submits a project creation request
- **THEN** the server responds with 403 and creates no record

#### Scenario: Unauthenticated API request
- **WHEN** a request without a valid session calls a protected API endpoint
- **THEN** the server responds with 401 and performs no operation

#### Scenario: Unknown permission
- **WHEN** an operation requires a permission that no role grants
- **THEN** every non-administrator is denied and only the administrator role is allowed

### Requirement: Immediate authorization updates
Changes to a user's roles or a role's permissions SHALL affect that user's next authorized request without requiring a new login.

#### Scenario: Grant takes effect immediately
- **WHEN** an administrator grants a role to a signed-in user
- **THEN** the user's next request requiring that role's permission is allowed

#### Scenario: Revocation takes effect immediately
- **WHEN** an administrator revokes a role from a signed-in user
- **THEN** the user's next request requiring that role's permission is denied

### Requirement: Assignment integrity
Deleting a role or permission SHALL remove its dependent assignments; the system SHALL prevent removing the last administrator assignment.

#### Scenario: Role deletion
- **WHEN** an administrator deletes a non-built-in role
- **THEN** the role is removed and no user or permission still references it

#### Scenario: Permission deletion
- **WHEN** an administrator deletes a permission
- **THEN** that permission is removed from every role that granted it

#### Scenario: Last administrator removal
- **WHEN** an administrator attempts to remove the administrator role from the only user holding it
- **THEN** the system rejects the change and keeps that user as an administrator
