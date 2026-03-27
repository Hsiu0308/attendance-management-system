## ADDED Requirements

### Requirement: User can assign a delegate for notification receiving
The system SHALL allow users to assign one active delegate for notification receiving during a defined effective period.

#### Scenario: Delegate assignment active
- **WHEN** a user sets a delegate with a current effective period
- **THEN** the system marks the delegate relationship as active for notifications

### Requirement: Delegate receives workflow notifications
The system SHALL deliver workflow notifications to both the original user and active delegate.

#### Scenario: Leave request status update notification
- **WHEN** a leave request status changes for a user with an active delegate
- **THEN** the system sends notification to both the user and the delegate

### Requirement: Delegate cannot approve on behalf of user in MVP
The system MUST NOT allow delegates to perform approval actions based only on delegate relationship.

#### Scenario: Delegate tries to approve request
- **WHEN** a delegate account without approver role attempts an approval action
- **THEN** the system rejects the action as unauthorized
