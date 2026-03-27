## ADDED Requirements

### Requirement: Development stack runs with Docker Compose
The system SHALL provide a Docker Compose configuration to run frontend, backend, Postgres, and pgAdmin services together.

#### Scenario: Start development environment
- **WHEN** a developer runs the compose up command in project root
- **THEN** frontend, backend, Postgres, and pgAdmin services start with expected network connectivity

### Requirement: pgAdmin is available for database administration in development
The system SHALL expose pgAdmin web interface for development database management.

#### Scenario: Open pgAdmin web UI
- **WHEN** a developer opens the configured pgAdmin URL
- **THEN** the pgAdmin login page is accessible and can connect to the compose Postgres service
