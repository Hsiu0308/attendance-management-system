## ADDED Requirements

### Requirement: System sends email notifications for key workflow events
The system SHALL send email notifications for onboarding, request submission, and approval result events.

#### Scenario: Request submission email
- **WHEN** a user successfully submits a leave or overtime request
- **THEN** the system sends confirmation email to the requester and pending-action email to the next approver

#### Scenario: Approval result email
- **WHEN** a leave or overtime request is approved or rejected
- **THEN** the system sends result email to the requester

### Requirement: Email failures are logged
The system SHALL record notification delivery failures for later retry and auditing.

#### Scenario: SMTP failure occurs
- **WHEN** email sending fails due to transient SMTP error
- **THEN** the system stores failure details and marks the notification as retryable
