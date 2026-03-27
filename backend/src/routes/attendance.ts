import { Router } from "express";
import { z } from "zod";
import { MissedAttendanceStatus, MissingAttendanceType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { applyApprovedAdjustmentWithDb, evaluateMissedAttendanceRequest } from "../lib/missed-attendance-policy.js";

const router = Router();
const dateKeyRegex = /^\d{4}-\d{2}-\d{2}$/;

function dateKeyOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function getLateInfo(now: Date, userId: string) {
  const schedules = await prisma.workSchedule.findMany({
    where: {
      id: {
        in: [`user:${userId}`, "default"],
      },
    },
    select: { id: true, workStart: true },
  });
  const scheduleById = new Map(schedules.map((item) => [item.id, item]));
  const schedule = scheduleById.get(`user:${userId}`) ?? scheduleById.get("default");
  const start = schedule?.workStart ?? "09:00";
  const [h, m] = start.split(":").map(Number);

  const workStart = new Date(now);
  workStart.setHours(h, m, 0, 0);

  if (now <= workStart) {
    return {
      isLate: false,
      lateMinutes: 0,
      reminder: "準時打卡",
    };
  }

  const lateMinutes = Math.floor((now.getTime() - workStart.getTime()) / 60000);
  return {
    isLate: true,
    lateMinutes,
    reminder: `遲到 ${lateMinutes} 分鐘`,
  };
}

router.post("/clock-in", async (req, res) => {
  const now = new Date();
  const dateKey = dateKeyOf(now);
  const userId = req.auth!.userId;

  const activeSession = await prisma.attendanceRecord.findFirst({
    where: { userId, clockOutAt: null },
    orderBy: { clockInAt: "desc" },
  });

  if (activeSession) {
    return res.status(409).json({ message: "Current session already clocked in" });
  }

  const record = await prisma.attendanceRecord.create({
    data: { userId, dateKey, clockInAt: now },
  });

  const lateInfo = await getLateInfo(now, userId);
  return res.status(201).json({
    ...record,
    ...lateInfo,
  });
});

router.post("/clock-out", async (req, res) => {
  const userId = req.auth!.userId;
  const now = new Date();

  const record = await prisma.attendanceRecord.findFirst({
    where: { userId, clockOutAt: null },
    orderBy: { clockInAt: "desc" },
  });

  if (!record) {
    return res.status(409).json({
      message: "Clock-in record not found. Submit missed attendance adjustment.",
      adjustmentEligible: true,
      missingType: MissingAttendanceType.CLOCK_IN,
      dateKey: dateKeyOf(now),
    });
  }
  if (record.clockOutAt) {
    return res.status(409).json({ message: "Already clocked out" });
  }

  const updated = await prisma.attendanceRecord.update({
    where: { id: record.id },
    data: { clockOutAt: now },
  });

  return res.json(updated);
});

router.post("/missed-requests", async (req, res) => {
  const schema = z.object({
    dateKey: z.string().regex(dateKeyRegex),
    missingType: z.nativeEnum(MissingAttendanceType),
    reason: z.string().trim().min(1).max(500),
    evidenceNote: z.string().trim().max(1000).optional(),
    requestedClockInAt: z.string().datetime().optional(),
    requestedClockOutAt: z.string().datetime().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const userId = req.auth!.userId;
  const payload = parsed.data;
  const attendanceRecord = await prisma.attendanceRecord.findFirst({
    where: {
      userId,
      dateKey: payload.dateKey,
    },
    orderBy: { clockInAt: "desc" },
  });

  if (payload.missingType === MissingAttendanceType.CLOCK_OUT && !attendanceRecord) {
    return res.status(400).json({ message: "Missing clock-out requires an existing clock-in record" });
  }

  const evaluation = await evaluateMissedAttendanceRequest({
    db: prisma,
    userId,
    dateKey: payload.dateKey,
    missingType: payload.missingType,
    evidenceNote: payload.evidenceNote,
  });

  if (!evaluation.matchedPolicy.submittedWithinWindow) {
    return res.status(400).json({ message: "Submission window expired" });
  }

  const created = await prisma.$transaction(async (tx) => {
    const request = await tx.missedAttendanceRequest.create({
      data: {
        userId,
        attendanceRecordId: attendanceRecord?.id,
        dateKey: payload.dateKey,
        missingType: payload.missingType,
        reason: payload.reason,
        evidenceNote: payload.evidenceNote,
        requestedClockInAt: payload.requestedClockInAt ? new Date(payload.requestedClockInAt) : undefined,
        requestedClockOutAt: payload.requestedClockOutAt ? new Date(payload.requestedClockOutAt) : undefined,
        status: evaluation.status,
        matchedPolicy: evaluation.matchedPolicy,
        decisionNote: evaluation.status === MissedAttendanceStatus.APPROVED ? "Auto-approved by policy" : null,
        decidedAt: evaluation.status === MissedAttendanceStatus.APPROVED ? new Date() : null,
      },
    });

    await tx.attendanceAuditEvent.createMany({
      data: [
        {
          requestId: request.id,
          actorId: userId,
          action: "submitted",
          payload: {
            missingType: payload.missingType,
            dateKey: payload.dateKey,
          },
        },
        {
          requestId: request.id,
          actorId: userId,
          action: "policy_evaluated",
          payload: evaluation.matchedPolicy,
        },
      ],
    });

    if (request.status === MissedAttendanceStatus.APPROVED) {
      await applyApprovedAdjustmentWithDb(tx, request);
      await tx.attendanceAuditEvent.create({
        data: {
          requestId: request.id,
          actorId: userId,
          action: "auto_approved",
          payload: {
            decisionNote: "Auto-approved by policy",
          },
        },
      });
    }

    return request;
  });

  return res.status(201).json(created);
});

router.get("/missed-requests", async (req, res) => {
  const userId = req.auth!.userId;
  const requests = await prisma.missedAttendanceRequest.findMany({
    where: { userId },
    include: {
      auditEvents: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return res.json(requests);
});

router.get("/missed-requests/pending", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const requests = await prisma.missedAttendanceRequest.findMany({
    where: { status: MissedAttendanceStatus.PENDING_APPROVAL },
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
      auditEvents: {
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return res.json(requests);
});

router.post("/missed-requests/:id/decision", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const schema = z.object({
    approve: z.boolean(),
    decisionNote: z.string().trim().min(1).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const request = await prisma.missedAttendanceRequest.findUnique({ where: { id: req.params.id } });
  if (!request) {
    return res.status(404).json({ message: "Request not found" });
  }
  if (request.status !== MissedAttendanceStatus.PENDING_APPROVAL) {
    return res.status(409).json({ message: "Request is not pending approval" });
  }

  const status = parsed.data.approve ? MissedAttendanceStatus.APPROVED : MissedAttendanceStatus.REJECTED;

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.missedAttendanceRequest.update({
      where: { id: request.id },
      data: {
        status,
        decisionNote: parsed.data.decisionNote,
        decidedById: req.auth!.userId,
        decidedAt: new Date(),
      },
    });

    if (status === MissedAttendanceStatus.APPROVED) {
      await applyApprovedAdjustmentWithDb(tx, next);
    }

    await tx.attendanceAuditEvent.create({
      data: {
        requestId: request.id,
        actorId: req.auth!.userId,
        action: status === MissedAttendanceStatus.APPROVED ? "approved" : "rejected",
        payload: {
          decisionNote: parsed.data.decisionNote,
        },
      },
    });

    return next;
  });

  return res.json(updated);
});

router.get("/history", async (req, res) => {
  const schema = z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  });
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid query" });
  }

  const where = {
    userId: req.auth!.userId,
    ...(result.data.from || result.data.to
      ? {
          clockInAt: {
            gte: result.data.from ? new Date(result.data.from) : undefined,
            lte: result.data.to ? new Date(result.data.to) : undefined,
          },
        }
      : {}),
  };

  const records = await prisma.attendanceRecord.findMany({
    where,
    include: {
      missedAttendanceRequests: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { clockInAt: "desc" },
  });
  return res.json(
    records.map((record) => {
      const latestRequest = record.missedAttendanceRequests[0] ?? null;
      return {
        ...record,
        adjustmentEligible: record.clockOutAt === null,
        adjustmentStatus: latestRequest?.status ?? null,
      };
    })
  );
});

router.get("/all", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const records = await prisma.attendanceRecord.findMany({
    include: {
      user: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: { clockInAt: "desc" },
    take: 100,
  });
  return res.json(records);
});

export default router;

