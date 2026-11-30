# Spec Delta

## Purpose

Provides the interface where authorized administrators inspect users and manage the roles, permissions, and assignments that drive access control.

## ADDED Requirements

### Requirement: Console access restriction
The system SHALL allow the admin console and its data APIs only for signed-in users holding `admin:access`; other users MUST see an access-denied state and receive no management data.

#### Scenario: Non-administrator opens the console
- **WHEN** a signed-in user without `admin:access` navigates to an admin route
- **THEN** the client shows an access-denied page and the console APIs respond with 403

#### Scenario: Administrator navigation
- **WHEN** a user with `admin:access` signs in
- **THEN** the admin navigation entry is visible and the console loads

#### Scenario: Unauthenticated admin request
- **WHEN** a request without a session calls an admin API
- **THEN** the server responds with 401 and returns no management data

### Requirement: User overview
The console SHALL list all local users with display name, email, assigned roles, and last sign-in time, and SHALL support searching by name or email.

#### Scenario: Browse users
- **WHEN** an administrator opens the users view
- **THEN** every provisioned user is listed with their current role names

#### Scenario: Search users
- **WHEN** an administrator enters part of a name or email
- **THEN** the list shows only matching users and reports when no user matches

### Requirement: Role management
The console SHALL let administrators create, rename, describe, and delete roles and set each role's permission grants, while presenting the built-in administrator role as read-only.

#### Scenario: Create a role
- **WHEN** an administrator creates a role with a unique name and selects permissions
- **THEN** the role appears in the catalog with exactly the selected permissions

#### Scenario: Duplicate role name
- **WHEN** an administrator submits a role name that already exists, ignoring case
- **THEN** the form shows a validation error and no role is created

#### Scenario: Delete a role
- **WHEN** an administrator confirms deletion of a non-built-in role
- **THEN** the role disappears and users who held it no longer list it

#### Scenario: Edit the built-in role
- **WHEN** an administrator opens the administrator role
- **THEN** its name and grants are shown as locked with an explanation

### Requirement: Permission management
The console SHALL let administrators create, edit, and delete permissions identified by a namespaced key and a description, rejecting duplicate keys.

#### Scenario: Create a permission
- **WHEN** an administrator creates a permission with a unique key
- **THEN** the permission is available for assignment to roles

#### Scenario: Duplicate permission key
- **WHEN** an administrator submits a permission key that already exists, ignoring case
- **THEN** the form shows a validation error and no permission is created

#### Scenario: Delete an assigned permission
- **WHEN** an administrator confirms deletion of a permission granted to roles
- **THEN** the permission is removed from those roles and the affected roles reflect the change

### Requirement: User role assignment
The console SHALL let administrators assign and remove roles for a user, applying changes immediately and enforcing the last-administrator protection.

#### Scenario: Assign a role
- **WHEN** an administrator adds a role to a user
- **THEN** the user's role list updates and their effective permissions include the new role's grants on the next request

#### Scenario: Remove the final administrator
- **WHEN** an administrator removes the administrator role from the only administrator
- **THEN** the console reports an error and the assignment remains

### Requirement: Console feedback and safety
The console SHALL validate inputs before submission, require confirmation for destructive actions, and show success or failure feedback for every mutation.

#### Scenario: Invalid input
- **WHEN** an administrator submits an empty required field or a key with invalid characters
- **THEN** the field shows an inline error and no request mutates data

#### Scenario: Destructive action
- **WHEN** an administrator chooses to delete a role, permission, or assignment
- **THEN** a confirmation step appears before the deletion is sent

#### Scenario: Failed mutation
- **WHEN** a console mutation fails because of a conflict or server error
- **THEN** the console shows the failure reason and leaves the displayed data unchanged
