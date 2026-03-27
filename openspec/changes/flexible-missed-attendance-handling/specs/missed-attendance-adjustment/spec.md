## ADDED Requirements

### Requirement: User can submit missed attendance adjustment request
The system SHALL allow an authenticated user to submit a missed attendance adjustment request for their own attendance date when a required clock-in or clock-out is missing.

#### Scenario: Submit request within allowed window
- **WHEN** a user submits a missed attendance request for a date within the configured submission window and includes reason details
- **THEN** the system stores the request with status `submitted` and links it to the target attendance date

#### Scenario: Reject submission outside allowed window
- **WHEN** a user submits a missed attendance request for a date outside the configured submission window
- **THEN** the system rejects the request with a validation error explaining the deadline rule

### Requirement: System applies flexible policy to route requests
The system SHALL evaluate each missed attendance request against configured policy rules and decide whether to auto-approve or route to manual approval.

#### Scenario: Auto-approve when all auto-approval rules are met
- **WHEN** a request satisfies configured auto-approval conditions including submission window, monthly quota, and evidence requirement
- **THEN** the system sets the request status to `approved`, records matched rule conditions, and updates final attendance result

#### Scenario: Route to manual approval when any rule fails
- **WHEN** a request fails any configured auto-approval condition
- **THEN** the system sets the request status to `pending_approval` and creates an approval task for authorized approvers

### Requirement: Authorized approvers can review and decide pending requests
The system SHALL allow authorized approvers to approve or reject pending missed attendance requests with decision comments.

#### Scenario: Approver approves request
- **WHEN** an authorized approver approves a pending request
- **THEN** the system records approver identity and comment, marks request as `approved`, and applies attendance correction

#### Scenario: Approver rejects request
- **WHEN** an authorized approver rejects a pending request
- **THEN** the system records approver identity and reason, marks request as `rejected`, and keeps the original missing attendance state

### Requirement: System keeps audit trail for missed attendance workflow
The system SHALL record an immutable audit trail for request submission, rule evaluation, approval decisions, and final attendance updates.

#### Scenario: Audit events are queryable
- **WHEN** an admin or authorized auditor requests audit history for a missed attendance request
- **THEN** the system returns chronological events including actor, timestamp, action, and key decision data