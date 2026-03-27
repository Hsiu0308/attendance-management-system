## ADDED Requirements

### Requirement: New user receives first-login password reset link
The system SHALL send a one-time first-login password reset link when an admin creates a new user account.

#### Scenario: Link is sent after user creation
- **WHEN** an admin successfully creates a new user account with a valid email
- **THEN** the system sends an email containing a time-limited one-time reset link to that email address

#### Scenario: Expired or used token cannot be reused
- **WHEN** a user opens an expired or already-consumed reset token
- **THEN** the system rejects the token and requires generation of a new reset link

### Requirement: Password is never sent in plain text
The system MUST NOT send plain text passwords through email.

#### Scenario: Account onboarding email content
- **WHEN** onboarding email content is generated
- **THEN** the email includes only reset-link instructions and no plain text password value
