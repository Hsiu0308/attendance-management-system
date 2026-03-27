import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const router = Router();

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
    return res.status(404).json({ message: "Clock-in record not found" });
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
    orderBy: { clockInAt: "desc" },
  });
  return res.json(records);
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

