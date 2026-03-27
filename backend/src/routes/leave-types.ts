import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

router.get("/", async (_req, res) => {
  const leaveTypes = await prisma.leaveType.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, code: true, name: true },
  });

  return res.json(leaveTypes);
});

export default router;
