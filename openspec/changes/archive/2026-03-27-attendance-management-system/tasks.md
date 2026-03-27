## 1. Project Setup and Infrastructure

- [x] 1.1 Create monorepo structure with frontend, backend, and shared configuration
- [x] 1.2 Initialize frontend React TypeScript application scaffold
- [x] 1.3 Initialize backend Express TypeScript application scaffold
- [x] 1.4 Add Docker Compose with frontend, backend, Postgres, and pgAdmin services
- [x] 1.5 Add backend Dockerfile and frontend Dockerfile for development
- [x] 1.6 Add environment variable templates and local development defaults

## 2. Database and Core Backend Foundation

- [x] 2.1 Define Postgres schema for users, roles, attendance, leave, overtime, approvals, delegations, and notifications
- [x] 2.2 Add migrations and seed data for default admin and baseline leave types
- [x] 2.3 Implement authentication foundation with JWT-based session handling
- [x] 2.4 Implement first-login reset-token workflow for newly created users
- [x] 2.5 Implement RBAC middleware for admin and user role enforcement

## 3. Business APIs

- [x] 3.1 Implement admin user CRUD endpoints with audit logging
- [x] 3.2 Implement attendance clock-in, clock-out, and history endpoints
- [x] 3.3 Implement leave request submission and two-level approval endpoints
- [x] 3.4 Implement overtime request submission and two-level approval endpoints
- [x] 3.5 Implement delegation assignment and notification routing behavior
- [x] 3.6 Implement email notification service for onboarding and workflow events

## 4. Frontend MVP Screens

- [x] 4.1 Implement login and first-login password reset flows
- [x] 4.2 Implement attendance page for clock-in/clock-out and daily record list
- [x] 4.3 Implement leave and overtime request submission pages
- [x] 4.4 Implement approval inbox page for approvers
- [x] 4.5 Implement admin user management page

## 5. Validation and Delivery

- [x] 5.1 Add backend unit and integration tests for auth, attendance, and approval flows
- [x] 5.2 Add frontend end-to-end happy path tests for core user journeys
- [x] 5.3 Verify Docker Compose start-up and service health checks
- [x] 5.4 Validate role-based access constraints and delegate non-approval restriction
- [x] 5.5 Document setup and run instructions in project README