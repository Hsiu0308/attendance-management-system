## MODIFIED Requirements

### Requirement: User can clock in and clock out
The system SHALL allow authenticated users to create one clock-in and one clock-out record per workday, and SHALL classify incomplete attendance as missing attendance that can be resolved only through the missed attendance adjustment workflow.

#### Scenario: Successful clock in
- **WHEN** an authenticated user submits a clock-in request and no active open attendance record exists for the same day
- **THEN** the system creates an attendance record with clock-in timestamp and status set to in-progress

#### Scenario: Successful clock out
- **WHEN** an authenticated user submits a clock-out request for an in-progress attendance record on the same day
- **THEN** the system updates the attendance record with clock-out timestamp and status set to completed

#### Scenario: Missing clock-out is marked for adjustment
- **WHEN** the workday boundary is reached and an in-progress attendance record still has no clock-out timestamp
- **THEN** the system marks the attendance state as missing-clock-out and exposes it as eligible for missed attendance adjustment

#### Scenario: Missing clock-in is marked for adjustment
- **WHEN** a user submits a clock-out-like correction attempt for a day without a valid clock-in record
- **THEN** the system rejects direct completion and marks the day as missing-clock-in requiring missed attendance adjustment