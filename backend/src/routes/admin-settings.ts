import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const router = Router();

const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const policyIdSchema = z.string().trim().min(1);

router.get("/work-hours", async (_req, res) => {
  const schedule = await prisma.workSchedule.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      workStart: "09:00",
      workEnd: "18:00",
    },
  });
  return res.json(schedule);
});

router.put("/work-hours", async (req, res) => {
  const schema = z.object({
    workStart: z.string().regex(hhmmRegex),
    workEnd: z.string().regex(hhmmRegex),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const schedule = await prisma.workSchedule.upsert({
    where: { id: "default" },
    update: {
      workStart: result.data.workStart,
      workEnd: result.data.workEnd,
    },
    create: {
      id: "default",
      workStart: result.data.workStart,
      workEnd: result.data.workEnd,
    },
  });

  return res.json(schedule);
});

router.get("/missed-attendance-policy", async (req, res) => {
  const querySchema = z.object({
    userId: policyIdSchema.optional(),
  });
  const result = querySchema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid query" });
  }

  const id = result.data.userId ? `user:${result.data.userId}` : "default";
  const defaultPolicy = await prisma.missedAttendancePolicy.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      submissionWindowDays: 3,
      monthlyQuota: 2,
      requireEvidence: false,
      autoApproveMaxIn30Days: 1,
    },
  });

  const policy = id === "default" ? defaultPolicy : await prisma.missedAttendancePolicy.findUnique({ where: { id } });
  return res.json({
    policy: policy ?? defaultPolicy,
    isOverride: Boolean(policy && id !== "default"),
  });
});

router.put("/missed-attendance-policy", async (req, res) => {
  const schema = z.object({
    userId: policyIdSchema.optional(),
    submissionWindowDays: z.number().int().min(0).max(30),
    monthlyQuota: z.number().int().min(0).max(50),
    requireEvidence: z.boolean(),
    autoApproveMaxIn30Days: z.number().int().min(0).max(50),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const id = result.data.userId ? `user:${result.data.userId}` : "default";
  const policy = await prisma.missedAttendancePolicy.upsert({
    where: { id },
    update: {
      submissionWindowDays: result.data.submissionWindowDays,
      monthlyQuota: result.data.monthlyQuota,
      requireEvidence: result.data.requireEvidence,
      autoApproveMaxIn30Days: result.data.autoApproveMaxIn30Days,
    },
    create: {
      id,
      submissionWindowDays: result.data.submissionWindowDays,
      monthlyQuota: result.data.monthlyQuota,
      requireEvidence: result.data.requireEvidence,
      autoApproveMaxIn30Days: result.data.autoApproveMaxIn30Days,
    },
  });

  return res.json(policy);
});

export default router;
