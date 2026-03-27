import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { prisma } from "../lib/prisma.js";
import { sendEmail } from "../lib/email.js";
import { signAuthToken } from "../lib/token.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: config.authRateLimitWindowMs,
  max: config.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    message: "Too many authentication attempts. Please try again later.",
  },
});

router.post("/login", authLimiter, async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
  });

  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const user = await prisma.user.findUnique({ where: { email: result.data.email } });
  if (!user || !user.isActive) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const isMatch = await bcrypt.compare(result.data.password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = signAuthToken({ userId: user.id, role: user.role });
  return res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
    },
  });
});

router.post("/request-password-reset", authLimiter, async (req, res) => {
  const schema = z.object({ email: z.string().email() });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const user = await prisma.user.findUnique({ where: { email: result.data.email } });
  if (!user) {
    return res.json({ message: "If email exists, reset link has been sent" });
  }

  const token = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30);

  await prisma.passwordResetToken.create({
    data: { userId: user.id, token, expiresAt },
  });

  await sendEmail(user.email, "Reset your password", `Use this token: ${token}`);

  return res.json({ message: "If email exists, reset link has been sent" });
});

router.post("/reset-password", authLimiter, async (req, res) => {
  const schema = z.object({
    token: z.string().min(10),
    password: z.string().min(8),
  });

  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: "Invalid payload" });
  }

  const resetToken = await prisma.passwordResetToken.findUnique({ where: { token: result.data.token } });
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
    return res.status(400).json({ message: "Invalid token" });
  }

  const passwordHash = await bcrypt.hash(result.data.password, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetToken.userId },
      data: {
        passwordHash,
        mustChangePassword: false,
      },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return res.json({ message: "Password reset successful" });
});

export default router;
