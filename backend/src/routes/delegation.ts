import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";

const router = Router();

router.post("/", async (req, res) => {
  const schema = z.object({
    delegateId: z.string().uuid(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
  });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const delegation = await prisma.delegation.create({
    data: {
      delegatorId: req.auth!.userId,
      delegateId: result.data.delegateId,
      startAt: new Date(result.data.startAt),
      endAt: new Date(result.data.endAt),
    },
  });

  return res.status(201).json(delegation);
});

router.get("/mine", async (req, res) => {
  const delegations = await prisma.delegation.findMany({
    where: { delegatorId: req.auth!.userId },
    include: { delegate: { select: { id: true, name: true, email: true } } },
  });
  return res.json(delegations);
});

export default router;
