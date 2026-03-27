import cors from "cors";
import express from "express";
import helmet from "helmet";
import authRoutes from "./routes/auth.js";
import accountRoutes from "./routes/account.js";
import adminSettingsRoutes from "./routes/admin-settings.js";
import adminUserRoutes from "./routes/admin-users.js";
import attendanceRoutes from "./routes/attendance.js";
import leaveRoutes from "./routes/leave.js";
import overtimeRoutes from "./routes/overtime.js";
import delegationRoutes from "./routes/delegation.js";
import leaveTypesRoutes from "./routes/leave-types.js";
import { requireAuth, requirePasswordUpdated, requireRole } from "./middleware/auth.js";
import { config } from "./config.js";
import { prisma } from "./lib/prisma.js";

export const app = express();

const allowedOrigins = config.corsAllowedOrigins;

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("CORS origin not allowed"));
    },
  })
);
app.use(helmet());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: "up" });
  } catch {
    res.status(503).json({ ok: false, db: "down" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/account", requireAuth, accountRoutes);
app.use("/api/admin/settings", requireAuth, requirePasswordUpdated, requireRole("ADMIN"), adminSettingsRoutes);
app.use("/api/admin/users", requireAuth, requirePasswordUpdated, requireRole("ADMIN"), adminUserRoutes);
app.use("/api/attendance", requireAuth, requirePasswordUpdated, attendanceRoutes);
app.use("/api/leave-types", requireAuth, requirePasswordUpdated, leaveTypesRoutes);
app.use("/api/leave", requireAuth, requirePasswordUpdated, leaveRoutes);
app.use("/api/overtime", requireAuth, requirePasswordUpdated, overtimeRoutes);
app.use("/api/delegations", requireAuth, requirePasswordUpdated, delegationRoutes);
