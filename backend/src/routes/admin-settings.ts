import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const router = Router();

const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

export default router;
