# Spec Delta

## Purpose

Provides a small set of project records whose operations are protected by distinct permissions, making allowed and denied access visible in the interface and through the API.

## ADDED Requirements

### Requirement: Project list
The system SHALL show signed-in users with `projects:read` a list of all projects containing name, description, creator, and creation time.

#### Scenario: Viewer browses projects
- **WHEN** a user holding `projects:read` opens the projects page
- **THEN** the page lists every project with its details and shows an empty state when none exist

#### Scenario: Missing read permission
- **WHEN** a signed-in user without `projects:read` opens the projects page
- **THEN** the API responds with 403 and the page explains that read access is required without revealing project data

### Requirement: Project creation
The system SHALL let users with `projects:create` add a project with a required name of 1 to 100 characters and an optional description of at most 500 characters, recording the creator and creation time.

#### Scenario: Authorized creation
- **WHEN** a user with `projects:create` submits a valid project
- **THEN** the project is stored, attributed to that user, and appears in the list

#### Scenario: Denied creation
- **WHEN** a user without `projects:create` submits a project
- **THEN** the server responds with 403 and stores no project

#### Scenario: Invalid project input
- **WHEN** a submission has an empty name or a description longer than 500 characters
- **THEN** the form reports the invalid field and no project is stored

### Requirement: Project update
The system SHALL let users with `projects:update` change a project's name and description and SHALL report unknown projects as not found.

#### Scenario: Authorized update
- **WHEN** a user with `projects:update` saves valid changes to an existing project
- **THEN** the list shows the updated details

#### Scenario: Denied update
- **WHEN** a user without `projects:update` submits changes
- **THEN** the server responds with 403 and the project is unchanged

#### Scenario: Unknown project
- **WHEN** a user updates or deletes a project identifier that does not exist
- **THEN** the server responds with 404

### Requirement: Project deletion
The system SHALL let users with `projects:delete` remove a project after an in-interface confirmation.

#### Scenario: Authorized deletion
- **WHEN** a user with `projects:delete` confirms deletion of an existing project
- **THEN** the project is removed from the list

#### Scenario: Denied deletion
- **WHEN** a user without `projects:delete` sends a deletion request
- **THEN** the server responds with 403 and the project remains

### Requirement: Permission-aware interface
The projects interface SHALL hide or disable actions the signed-in user cannot perform and SHALL explain the reason, while the server remains authoritative.

#### Scenario: Viewer sees limited actions
- **WHEN** a user holding only `projects:read` views the list
- **THEN** create, edit, and delete controls are unavailable and the page indicates the user's access level

#### Scenario: Direct API attempt
- **WHEN** a user bypasses the interface and calls an action they lack permission to perform
- **THEN** the server returns 403 and the interface displays the denial message
