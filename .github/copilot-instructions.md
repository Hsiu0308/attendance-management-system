# Project Guidelines

## Build and Test

Run commands from repo root unless noted.

- Install frontend deps: `cd frontend && npm install`
- Install backend deps: `cd backend && npm install`
- Backend dev: `cd backend && npx prisma generate && npm run dev`
- Frontend dev: `cd frontend && npm run dev`
- Backend build: `cd backend && npm run build`
- Frontend build: `cd frontend && npm run build`
- Backend tests: `cd backend && npm test`
- Frontend E2E: `cd frontend && npm run e2e`
- Docker up: `docker compose up -d --build`
- Backend readiness check: `GET /health/ready` on `http://localhost:4000`

## Architecture

- Frontend stack: React + TypeScript + Vite with route guards in `frontend/src/App.tsx`.
- Shared frontend API client and auth/session logic live in `frontend/src/lib/api.ts` and `frontend/src/lib/auth.ts`.
- Backend stack: Express + TypeScript + Prisma, route mounting in `backend/src/app.ts`.
- Auth and RBAC are middleware-first (`requireAuth`, `requirePasswordUpdated`, `requireRole`) in `backend/src/middleware/auth.ts`.
- Data model source of truth is `backend/prisma/schema.prisma`.

See `README.md` for setup and service URLs.
See `openspec/changes/archive/2026-03-27-attendance-management-system/design.md` for implementation decisions and tradeoffs.

## Code Style

- Keep changes minimal and scoped; preserve public API behavior unless task requires a change.
- Follow existing TypeScript/React patterns in nearby files instead of introducing new styles.
- Use explicit error rendering in UI (`error`/`status-ok` message blocks) for async actions.
- Backend uses ESM imports with `.js` extension in TypeScript source files; keep that pattern.

## Conventions

- Use centralized API error mapping via `getApiErrorMessage` in `frontend/src/lib/feedback.ts`.
- On auth failures (401), clear session and redirect to login; do not keep stale localStorage user state.
- Attendance lateness is schedule-based and supports user-specific schedule override (`user:<id>`) with fallback to `default`.
- Prefer idempotent seed/migration patterns (`upsert`) for local environment recovery.

## Pitfalls

- Docker bind mounts + `/app/node_modules` volume can leave runtime deps stale after package changes.
- If backend fails with missing package errors in Docker, run `docker compose exec backend npm install` and restart backend.
- After Prisma schema changes in containerized dev, regenerate client: `docker compose exec backend npx prisma generate`.
- Frontend previously generated `.js` artifacts in `src`; keep `frontend/tsconfig.json` `noEmit: true`.
