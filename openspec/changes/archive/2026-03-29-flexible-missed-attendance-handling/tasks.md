## 1. Data Model and Configuration

- [x] 1.1 Add Prisma models for missed attendance request, decision snapshot, and audit events in backend/prisma/schema.prisma
- [x] 1.2 Create and validate migration for new models, indexes, and relations
- [x] 1.3 Extend seed logic with idempotent default missed-attendance policy values
- [x] 1.4 Regenerate Prisma client and confirm backend build passes with schema changes

## 2. Backend APIs and Policy Engine

- [x] 2.1 Add USER endpoints in backend/src/routes/attendance.ts for creating and listing own missed attendance requests
- [x] 2.2 Add ADMIN endpoints in backend/src/routes/admin-settings.ts for reading and updating missed-attendance policies (default and user override)
- [x] 2.3 Implement policy evaluator service to determine auto-approve vs pending_approval and persist matched rule conditions
- [x] 2.4 Add approval decision endpoints and role checks for approving/rejecting pending requests
- [x] 2.5 Emit audit log events for submission, rule evaluation, decision, and attendance result updates

## 3. Attendance Integration and State Consistency

- [x] 3.1 Update attendance lifecycle logic to mark missing-clock-in and missing-clock-out states as adjustment candidates
- [x] 3.2 Apply approved adjustments to final attendance results without mutating original event chronology
- [x] 3.3 Prevent direct completion paths that bypass missed attendance workflow
- [x] 3.4 Ensure API responses expose adjustment eligibility and current resolution status

## 4. Frontend UX and Workflow Integration

- [x] 4.1 Add missing-attendance indicators and adjustment request entry in frontend/src/pages/AttendancePage.tsx
- [x] 4.2 Add adjustment request status and audit timeline fields in frontend/src/pages/RecordsPage.tsx
- [x] 4.3 Integrate pending missed-attendance approvals into frontend/src/pages/ApprovalsPage.tsx
- [x] 4.4 Extend frontend/src/lib/api.ts and frontend/src/lib/feedback.ts mapping for new endpoints and errors
- [x] 4.5 Add admin policy management UI in existing settings flow with default/user override controls

## 5. Validation, Testing, and Rollout Safety

- [x] 5.1 Add backend integration tests for submission window, quota rules, auto-approval, manual approval, and RBAC constraints
- [x] 5.2 Add frontend E2E scenario for missing clock event to request submission to approval completion
- [x] 5.3 Add regression tests to ensure existing attendance history and auth/session behavior remain unchanged
- [x] 5.4 Document rollout order and fallback mode (disable auto-approval, keep manual approval only) in change notes