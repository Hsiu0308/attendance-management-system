-- Enums for missed attendance workflow
CREATE TYPE "MissingAttendanceType" AS ENUM ('CLOCK_IN', 'CLOCK_OUT');
CREATE TYPE "MissedAttendanceStatus" AS ENUM ('SUBMITTED', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- Policy table supports default and user-specific overrides
CREATE TABLE "MissedAttendancePolicy" (
  "id" TEXT NOT NULL,
  "submissionWindowDays" INTEGER NOT NULL DEFAULT 3,
  "monthlyQuota" INTEGER NOT NULL DEFAULT 2,
  "requireEvidence" BOOLEAN NOT NULL DEFAULT false,
  "autoApproveMaxIn30Days" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MissedAttendancePolicy_pkey" PRIMARY KEY ("id")
);

-- Request table stores user-submitted adjustment requests and decisions
CREATE TABLE "MissedAttendanceRequest" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "attendanceRecordId" TEXT,
  "dateKey" TEXT NOT NULL,
  "missingType" "MissingAttendanceType" NOT NULL,
  "reason" TEXT NOT NULL,
  "evidenceNote" TEXT,
  "requestedClockInAt" TIMESTAMP(3),
  "requestedClockOutAt" TIMESTAMP(3),
  "status" "MissedAttendanceStatus" NOT NULL DEFAULT 'SUBMITTED',
  "matchedPolicy" JSONB,
  "decidedById" TEXT,
  "decisionNote" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MissedAttendanceRequest_pkey" PRIMARY KEY ("id")
);

-- Immutable audit events for request lifecycle
CREATE TABLE "AttendanceAuditEvent" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "payload" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AttendanceRecord_userId_dateKey_idx" ON "AttendanceRecord"("userId", "dateKey");
CREATE INDEX "MissedAttendanceRequest_userId_dateKey_idx" ON "MissedAttendanceRequest"("userId", "dateKey");
CREATE INDEX "MissedAttendanceRequest_status_createdAt_idx" ON "MissedAttendanceRequest"("status", "createdAt");
CREATE INDEX "AttendanceAuditEvent_requestId_createdAt_idx" ON "AttendanceAuditEvent"("requestId", "createdAt");

ALTER TABLE "MissedAttendanceRequest"
  ADD CONSTRAINT "MissedAttendanceRequest_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MissedAttendanceRequest"
  ADD CONSTRAINT "MissedAttendanceRequest_attendanceRecordId_fkey"
  FOREIGN KEY ("attendanceRecordId") REFERENCES "AttendanceRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "MissedAttendanceRequest"
  ADD CONSTRAINT "MissedAttendanceRequest_decidedById_fkey"
  FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AttendanceAuditEvent"
  ADD CONSTRAINT "AttendanceAuditEvent_requestId_fkey"
  FOREIGN KEY ("requestId") REFERENCES "MissedAttendanceRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AttendanceAuditEvent"
  ADD CONSTRAINT "AttendanceAuditEvent_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
