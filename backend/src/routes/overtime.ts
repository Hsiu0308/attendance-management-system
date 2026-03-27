import { RequestStatus } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { notifyAllAdmins, notifyUserAndActiveDelegates } from "../lib/workflow-notify.js";

const router = Router();

router.post("/", async (req, res) => {
  const schema = z.object({
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    reason: z.string().min(1),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const request = await prisma.overtimeRequest.create({
    data: {
      userId: req.auth!.userId,
      startAt: new Date(result.data.startAt),
      endAt: new Date(result.data.endAt),
      reason: result.data.reason,
      status: RequestStatus.PENDING,
      level: 1,
    },
  });

  await notifyUserAndActiveDelegates(
    request.userId,
    "Overtime request submitted",
    `Your overtime request ${request.id} is submitted and pending approval.`
  );
  await notifyAllAdmins("Overtime request awaiting approval", `Request ${request.id} requires approval.`);

  return res.status(201).json(request);
});

router.post("/:id/approve", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }
  const approverId = req.auth.userId;

  const request = await prisma.overtimeRequest.findUnique({ where: { id: req.params.id } });
  if (!request) {
    return res.status(404).json({ message: "Not found" });
  }
  if (request.status !== RequestStatus.PENDING) {
    return res.status(409).json({ message: "Already finalized" });
  }

  if (request.level === 1) {
    const updated = await prisma.overtimeRequest.update({
      where: { id: request.id },
      data: { level: 2 },
    });

    await prisma.auditLog.create({
      data: {
        actorId: approverId,
        action: "overtime.approve.level1",
        payload: JSON.stringify({ requestId: updated.id, approverId }),
      },
    });

    await notifyUserAndActiveDelegates(
      updated.userId,
      "Overtime request moved to level 2",
      `Your overtime request ${updated.id} passed first-level approval.`
    );
    return res.json(updated);
  }

  const updated = await prisma.overtimeRequest.update({
    where: { id: request.id },
    data: { status: RequestStatus.APPROVED },
  });

  await prisma.auditLog.create({
    data: {
      actorId: approverId,
      action: "overtime.approve.level2",
      payload: JSON.stringify({ requestId: updated.id, approverId }),
    },
  });

  await notifyUserAndActiveDelegates(
    updated.userId,
    "Overtime request approved",
    `Your overtime request ${updated.id} is fully approved.`
  );
  return res.json(updated);
});

router.post("/:id/reject", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const request = await prisma.overtimeRequest.update({
    where: { id: req.params.id },
    data: { status: RequestStatus.REJECTED },
  });
  await notifyUserAndActiveDelegates(
    request.userId,
    "Overtime request rejected",
    `Your overtime request ${request.id} was rejected.`
  );
  return res.json(request);
});

router.get("/mine", async (req, res) => {
  const requests = await prisma.overtimeRequest.findMany({
    where: { userId: req.auth!.userId },
    orderBy: { createdAt: "desc" },
  });
  return res.json(requests);
});

router.get("/pending", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const requests = await prisma.overtimeRequest.findMany({
    where: { status: RequestStatus.PENDING },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  return res.json(requests);
});

router.get("/all", async (req, res) => {
  if (req.auth?.role !== "ADMIN") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const requests = await prisma.overtimeRequest.findMany({
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return res.json(requests);
});

export default router;
