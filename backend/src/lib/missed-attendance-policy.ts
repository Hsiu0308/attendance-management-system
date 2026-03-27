import { MissedAttendanceRequest, MissedAttendanceStatus, MissingAttendanceType, Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";

type DbLike = Prisma.TransactionClient | typeof prisma;

export type EffectiveMissedAttendancePolicy = {
  id: string;
  submissionWindowDays: number;
  monthlyQuota: number;
  requireEvidence: boolean;
  autoApproveMaxIn30Days: number;
};

export type PolicyEvaluationResult = {
  status: MissedAttendanceStatus;
  matchedPolicy: {
    policyId: string;
    submissionWindowDays: number;
    monthlyQuota: number;
    requireEvidence: boolean;
    autoApproveMaxIn30Days: number;
    submittedWithinWindow: boolean;
    monthlyUsedCount: number;
    monthlyQuotaOk: boolean;
    evidenceProvided: boolean;
    recentApprovedCount: number;
    recentApprovalOk: boolean;
  };
};

function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0, 0));
}

function daysDiff(from: Date, to: Date): number {
  const ms = to.getTime() - from.getTime();
  return Math.floor(ms / 86400000);
}

export async function getEffectiveMissedAttendancePolicy(userId: string, db: DbLike = prisma): Promise<EffectiveMissedAttendancePolicy> {
  const [userPolicy, defaultPolicy] = await Promise.all([
    db.missedAttendancePolicy.findUnique({ where: { id: `user:${userId}` } }),
    db.missedAttendancePolicy.upsert({
      where: { id: "default" },
      update: {},
      create: {
        id: "default",
        submissionWindowDays: 3,
        monthlyQuota: 2,
        requireEvidence: false,
        autoApproveMaxIn30Days: 1,
      },
    }),
  ]);

  return userPolicy ?? defaultPolicy;
}

export async function evaluateMissedAttendanceRequest(params: {
  db?: DbLike;
  userId: string;
  dateKey: string;
  missingType: MissingAttendanceType;
  evidenceNote?: string;
}): Promise<PolicyEvaluationResult> {
  const db = params.db ?? prisma;
  const now = new Date();
  const effectivePolicy = await getEffectiveMissedAttendancePolicy(params.userId, db);
  const targetDate = new Date(`${params.dateKey}T00:00:00.000Z`);
  const submittedWithinWindow = daysDiff(targetDate, now) <= effectivePolicy.submissionWindowDays;

  const monthStart = startOfMonth(now);
  const [monthlyUsedCount, recentApprovedCount] = await Promise.all([
    db.missedAttendanceRequest.count({
      where: {
        userId: params.userId,
        createdAt: { gte: monthStart },
      },
    }),
    db.missedAttendanceRequest.count({
      where: {
        userId: params.userId,
        status: MissedAttendanceStatus.APPROVED,
        createdAt: { gte: new Date(now.getTime() - 30 * 86400000) },
      },
    }),
  ]);

  const evidenceProvided = Boolean(params.evidenceNote && params.evidenceNote.trim().length > 0);
  const monthlyQuotaOk = monthlyUsedCount < effectivePolicy.monthlyQuota;
  const recentApprovalOk = recentApprovedCount < effectivePolicy.autoApproveMaxIn30Days;

  const canAutoApprove =
    submittedWithinWindow &&
    monthlyQuotaOk &&
    recentApprovalOk &&
    (!effectivePolicy.requireEvidence || evidenceProvided);

  return {
    status: canAutoApprove ? MissedAttendanceStatus.APPROVED : MissedAttendanceStatus.PENDING_APPROVAL,
    matchedPolicy: {
      policyId: effectivePolicy.id,
      submissionWindowDays: effectivePolicy.submissionWindowDays,
      monthlyQuota: effectivePolicy.monthlyQuota,
      requireEvidence: effectivePolicy.requireEvidence,
      autoApproveMaxIn30Days: effectivePolicy.autoApproveMaxIn30Days,
      submittedWithinWindow,
      monthlyUsedCount,
      monthlyQuotaOk,
      evidenceProvided,
      recentApprovedCount,
      recentApprovalOk,
    },
  };
}

export async function applyApprovedAdjustment(request: MissedAttendanceRequest): Promise<void> {
  return applyApprovedAdjustmentWithDb(prisma, request);
}

export async function applyApprovedAdjustmentWithDb(db: DbLike, request: MissedAttendanceRequest): Promise<void> {
  if (request.attendanceRecordId) {
    const data: { clockInAt?: Date; clockOutAt?: Date } = {};

    if (request.missingType === MissingAttendanceType.CLOCK_IN && request.requestedClockInAt) {
      data.clockInAt = request.requestedClockInAt;
    }
    if (request.missingType === MissingAttendanceType.CLOCK_OUT && request.requestedClockOutAt) {
      data.clockOutAt = request.requestedClockOutAt;
    }

    if (Object.keys(data).length > 0) {
      await db.attendanceRecord.update({
        where: { id: request.attendanceRecordId },
        data,
      });
    }
    return;
  }

  if (request.missingType === MissingAttendanceType.CLOCK_IN && request.requestedClockInAt && request.requestedClockOutAt) {
    await db.attendanceRecord.create({
      data: {
        userId: request.userId,
        dateKey: request.dateKey,
        clockInAt: request.requestedClockInAt,
        clockOutAt: request.requestedClockOutAt,
      },
    });
  }
}
