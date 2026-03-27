import bcrypt from "bcryptjs";
import { RoleName } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { sendEmail } from "../lib/email.js";
import { config } from "../config.js";

const router = Router();
const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

router.get("/", async (_req, res) => {
  const defaultSchedule = await prisma.workSchedule.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      workStart: "09:00",
      workEnd: "18:00",
    },
  });

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, name: true, role: true, isActive: true, createdAt: true },
  });

  const scheduleIds = users.map((user) => `user:${user.id}`);
  const customSchedules = await prisma.workSchedule.findMany({
    where: { id: { in: scheduleIds } },
    select: { id: true, workStart: true, workEnd: true },
  });

  const customById = new Map(customSchedules.map((schedule) => [schedule.id, schedule]));
  const result = users.map((user) => {
    const custom = customById.get(`user:${user.id}`);
    return {
      ...user,
      workStart: custom?.workStart ?? defaultSchedule.workStart,
      workEnd: custom?.workEnd ?? defaultSchedule.workEnd,
      hasCustomWorkHours: Boolean(custom),
    };
  });

  return res.json(result);
});

router.post("/", async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    name: z.string().min(1),
    role: z.nativeEnum(RoleName).default(RoleName.USER),
    initialPassword: z.string().min(8).optional(),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const existing = await prisma.user.findUnique({ where: { email: result.data.email } });
  if (existing) {
    return res.status(409).json({ message: "Email already exists" });
  }

  const tempPassword = result.data.initialPassword ?? crypto.randomUUID();
  const passwordHash = await bcrypt.hash(tempPassword, 10);

  const user = await prisma.user.create({
    data: {
      email: result.data.email,
      name: result.data.name,
      role: result.data.role,
      passwordHash,
      mustChangePassword: true,
    },
  });

  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);
  await prisma.passwordResetToken.create({
    data: { userId: user.id, token, expiresAt },
  });

  const resetUrl = `${config.appBaseUrl}/reset-password?token=${token}&email=${encodeURIComponent(user.email)}`;
  await sendEmail(
    user.email,
    "Welcome to Attendance System",
    `First login reset URL: ${resetUrl}`
  );

  await prisma.auditLog.create({
    data: {
      actorId: req.auth?.userId,
      action: "admin.user.create",
      payload: JSON.stringify({ userId: user.id, email: user.email }),
    },
  });

  return res.status(201).json({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    temporaryPassword: result.data.initialPassword ? null : tempPassword,
    onboardingResetToken: token,
    onboardingResetUrl: resetUrl,
  });
});

router.patch("/:userId", async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    role: z.nativeEnum(RoleName).optional(),
    isActive: z.boolean().optional(),
    workStart: z.string().regex(hhmmRegex).nullable().optional(),
    workEnd: z.string().regex(hhmmRegex).nullable().optional(),
  });

  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const { workStart, workEnd, ...userPatch } = result.data;
  const hasWorkStart = workStart !== undefined;
  const hasWorkEnd = workEnd !== undefined;
  if (hasWorkStart !== hasWorkEnd) {
    return res.status(400).json({ message: "Work hours should include both start and end" });
  }

  const shouldClearSchedule = workStart === null && workEnd === null;
  const shouldSetSchedule = typeof workStart === "string" && typeof workEnd === "string";

  const user = await prisma.user.update({
    where: { id: req.params.userId },
    data: userPatch,
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  if (shouldClearSchedule) {
    await prisma.workSchedule.deleteMany({ where: { id: `user:${user.id}` } });
  }

  if (shouldSetSchedule) {
    await prisma.workSchedule.upsert({
      where: { id: `user:${user.id}` },
      update: { workStart, workEnd },
      create: {
        id: `user:${user.id}`,
        workStart,
        workEnd,
      },
    });
  }

  await prisma.auditLog.create({
    data: {
      actorId: req.auth?.userId,
      action: "admin.user.update",
      payload: JSON.stringify({ userId: user.id, hasWorkHoursUpdate: shouldClearSchedule || shouldSetSchedule }),
    },
  });

  return res.json(user);
});

router.post("/:userId/reset-password", async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.userId },
    select: { id: true, email: true, name: true, isActive: true },
  });

  if (!user || !user.isActive) {
    return res.status(404).json({ message: "User not found" });
  }

  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24);
  await prisma.passwordResetToken.create({
    data: { userId: user.id, token, expiresAt },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { mustChangePassword: true },
  });

  const resetUrl = `${config.appBaseUrl}/reset-password?token=${token}&email=${encodeURIComponent(user.email)}`;
  await sendEmail(user.email, "Attendance System password reset", `Reset URL: ${resetUrl}`);

  await prisma.auditLog.create({
    data: {
      actorId: req.auth?.userId,
      action: "admin.user.reset_password",
      payload: JSON.stringify({ userId: user.id }),
    },
  });

  return res.json({
    userId: user.id,
    email: user.email,
    resetToken: token,
    resetUrl,
    expiresAt,
  });
});

router.delete("/:userId", async (req, res) => {
  if (req.params.userId === req.auth?.userId) {
    return res.status(400).json({ message: "Cannot delete your own account" });
  }

  const target = await prisma.user.findUnique({
    where: { id: req.params.userId },
    select: { id: true, role: true, isActive: true },
  });
  if (!target) {
    return res.status(404).json({ message: "User not found" });
  }

  if (target.isActive) {
    return res.status(400).json({ message: "Deactivate user before deleting" });
  }

  if (target.role === RoleName.ADMIN) {
    const remainingAdmins = await prisma.user.count({
      where: {
        role: RoleName.ADMIN,
        id: { not: target.id },
      },
    });
    if (remainingAdmins === 0) {
      return res.status(400).json({ message: "At least one admin must remain" });
    }
  }

  await prisma.user.delete({ where: { id: target.id } });
  await prisma.workSchedule.deleteMany({ where: { id: `user:${target.id}` } });

  await prisma.auditLog.create({
    data: {
      actorId: req.auth?.userId,
      action: "admin.user.delete",
      payload: JSON.stringify({ userId: target.id, hardDelete: true }),
    },
  });

  return res.status(204).send();
});

router.patch("/:userId/status", async (req, res) => {
  const schema = z.object({ isActive: z.boolean() });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const user = await prisma.user.update({
    where: { id: req.params.userId },
    data: { isActive: result.data.isActive },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  await prisma.auditLog.create({
    data: {
      actorId: req.auth?.userId,
      action: "admin.user.status",
      payload: JSON.stringify({ userId: user.id, isActive: user.isActive }),
    },
  });

  return res.json(user);
});

export default router;
