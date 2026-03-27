## ADDED Requirements

### Requirement: User can submit leave requests with leave type
The system SHALL allow users to submit leave requests with leave type, date/time range, and reason.

#### Scenario: Submit annual leave request
- **WHEN** a user submits an annual leave request with valid balance and valid range
- **THEN** the system creates the request in pending status and reserves the requested leave amount

#### Scenario: Submit compensatory leave request
- **WHEN** a user submits a compensatory leave request with sufficient balance
- **THEN** the system creates the request in pending status and reserves the requested compensatory leave amount

### Requirement: Leave request follows two-level approval flow
The system MUST process leave requests through two approval levels: manager first, then admin or HR.

#### Scenario: First level approved
- **WHEN** manager approves a pending leave request at level one
- **THEN** the system advances the request to level two pending state

#### Scenario: Second level approved
- **WHEN** admin or HR approves a level-two pending leave request
- **THEN** the system marks the leave request as approved and finalizes leave balance deduction

#### Scenario: Rejected at any level
- **WHEN** any approver rejects the leave request
- **THEN** the system marks the request as rejected and releases any reserved leave amount
