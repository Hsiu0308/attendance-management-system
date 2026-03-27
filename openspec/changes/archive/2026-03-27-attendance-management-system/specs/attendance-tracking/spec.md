## ADDED Requirements

### Requirement: User can clock in and clock out
The system SHALL allow authenticated users to create one clock-in and one clock-out record per workday.

#### Scenario: Successful clock in
- **WHEN** an authenticated user submits a clock-in request and no active open attendance record exists for the same day
- **THEN** the system creates an attendance record with clock-in timestamp and status set to in-progress

#### Scenario: Successful clock out
- **WHEN** an authenticated user submits a clock-out request for an in-progress attendance record on the same day
- **THEN** the system updates the attendance record with clock-out timestamp and status set to completed

### Requirement: User can view daily attendance history
The system SHALL provide users with a query endpoint to retrieve their attendance records by date range.

#### Scenario: Query own attendance records
- **WHEN** a user requests attendance history within a valid date range
- **THEN** the system returns only records that belong to that user within the requested period