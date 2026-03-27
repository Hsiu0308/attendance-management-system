## ADDED Requirements

### Requirement: User can submit overtime requests
The system SHALL allow users to submit overtime requests with date/time range and reason.

#### Scenario: Submit overtime request
- **WHEN** a user submits a valid overtime request
- **THEN** the system creates the request in pending status

### Requirement: Overtime request follows two-level approval flow
The system MUST process overtime requests through two approval levels: manager first, then admin or HR.

#### Scenario: Overtime approved through both levels
- **WHEN** level-one and level-two approvers both approve the request
- **THEN** the system marks the overtime request as approved

#### Scenario: Overtime rejected at one level
- **WHEN** any approver rejects the request
- **THEN** the system marks the overtime request as rejected and closes the workflow

### Requirement: MVP excludes automatic comp-time conversion
The system MUST NOT automatically convert approved overtime hours into compensatory leave balances in this MVP.

#### Scenario: Approved overtime in MVP
- **WHEN** an overtime request is fully approved
- **THEN** the system stores approval result without changing compensatory leave balance automatically
