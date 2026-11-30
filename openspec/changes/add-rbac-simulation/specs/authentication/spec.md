# Spec Delta

## Purpose

Authenticates users against an externally hosted Casdoor OpenID Connect provider and maintains local sessions so the application can identify and authorize them on every request.

## ADDED Requirements

### Requirement: Casdoor sign-in
The system SHALL sign users in through the configured Casdoor OpenID Connect application using the authorization-code flow, returning them to the application callback after Casdoor authentication.

#### Scenario: Unauthenticated visitor signs in
- **WHEN** a visitor without a session selects "Sign in with Casdoor"
- **THEN** the browser is sent to the configured Casdoor authorization endpoint with the application's client identifier and registered callback URL

#### Scenario: Protected page requires sign-in
- **WHEN** a visitor without a session requests a protected application page
- **THEN** the system shows the sign-in page and preserves the requested page for after login

### Requirement: Callback validation and session creation
The system SHALL validate the authorization response state, exchange the authorization code at Casdoor, and create a server-side session only after a successful exchange.

#### Scenario: Successful callback
- **WHEN** Casdoor redirects back with a valid state and authorization code
- **THEN** the system exchanges the code, creates a session, and redirects the user to the page they originally requested

#### Scenario: Invalid or expired callback
- **WHEN** the callback carries an unknown state, an error parameter, or a code that cannot be exchanged
- **THEN** the system creates no session and shows a sign-in error without exposing provider details

### Requirement: User provisioning
On each successful login the system SHALL create the local user if absent and refresh profile fields (display name, email, avatar), preserving previously assigned roles.

#### Scenario: First login creates a user
- **WHEN** a Casdoor user with a previously unseen subject signs in
- **THEN** the system creates exactly one local user record linked to that subject and grants it no roles beyond bootstrap rules

#### Scenario: Returning user keeps assignments
- **WHEN** an existing user signs in after changing their Casdoor display name
- **THEN** the stored profile is updated and their existing role assignments are unchanged

### Requirement: Identity requirements
The system SHALL refuse to create a session when Casdoor does not supply a stable subject or an email address.

#### Scenario: Missing email
- **WHEN** a successful token exchange returns no email for the user
- **THEN** the system denies sign-in with an explanatory message and creates no local user or session

### Requirement: Session lifecycle
The system SHALL maintain sessions server-side with an HTTP-only, SameSite cookie, expire them after a configurable period, and invalidate them on logout.

#### Scenario: Authenticated request
- **WHEN** a request carries a valid session cookie
- **THEN** the system identifies the user and evaluates their current roles and permissions

#### Scenario: Logout
- **WHEN** a signed-in user chooses to log out
- **THEN** the server session is destroyed, the cookie is cleared, and subsequent requests are treated as unauthenticated

#### Scenario: Expired or invalid session
- **WHEN** a request carries a session that has expired or no longer exists
- **THEN** the system returns an unauthenticated response and the client shows the sign-in page

### Requirement: Current-user state
The system SHALL expose the signed-in user's profile, roles, and effective permissions to the client after login and on page reload.

#### Scenario: Reloading the application
- **WHEN** a signed-in user reloads the application
- **THEN** the client restores their identity and permissions without another Casdoor round trip

### Requirement: Safe post-login redirect
The system SHALL redirect after login only to same-origin application paths.

#### Scenario: External return target
- **WHEN** a login request supplies a return target that is not a same-origin path
- **THEN** the system ignores it and redirects to the default page
