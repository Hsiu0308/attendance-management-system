import bcrypt from "bcryptjs";
import request from "supertest";
import { RoleName } from "@prisma/client";
import { randomUUID } from "crypto";
import { afterAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { signAuthToken } from "../src/lib/token.js";

async function createUser(role: RoleName) {
  const password = "Passw0rd!";
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email: `${role.toLowerCase()}-${randomUUID()}@test.local`,
      name: `${role} Test`,
      passwordHash,
      role,
    },
  });

  return { user, password };
}

afterAll(async () => {
  await prisma.$disconnect();
});

describe("auth and attendance integration", () => {
  it("allows login and attendance clock in/out/history", async () => {
    const { user, password } = await createUser(RoleName.USER);

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    const token = loginRes.body.token as string;

    const clockInRes = await request(app)
      .post("/api/attendance/clock-in")
      .set("Authorization", `Bearer ${token}`)
      .send();
    expect(clockInRes.status).toBe(201);

    const clockOutRes = await request(app)
      .post("/api/attendance/clock-out")
      .set("Authorization", `Bearer ${token}`)
      .send();
    expect(clockOutRes.status).toBe(200);

    const historyRes = await request(app)
      .get("/api/attendance/history")
      .set("Authorization", `Bearer ${token}`);
    expect(historyRes.status).toBe(200);
    expect(Array.isArray(historyRes.body)).toBe(true);
    expect(historyRes.body.length).toBeGreaterThan(0);

    await prisma.attendanceRecord.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("blocks attendance before required password change", async () => {
    const { user, password } = await createUser(RoleName.USER);
    await prisma.user.update({
      where: { id: user.id },
      data: { mustChangePassword: true },
    });

    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({ email: user.email, password });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.mustChangePassword).toBe(true);

    const token = loginRes.body.token as string;

    const clockInRes = await request(app)
      .post("/api/attendance/clock-in")
      .set("Authorization", `Bearer ${token}`)
      .send();
    expect(clockInRes.status).toBe(403);
    expect(clockInRes.body.code).toBe("PASSWORD_CHANGE_REQUIRED");

    await prisma.user.delete({ where: { id: user.id } });
  });
});

describe("approval and role constraints", () => {
  it("supports two-level leave approval and forbids non-admin approval", async () => {
    const { user: adminLevel1 } = await createUser(RoleName.ADMIN);
    const { user: adminLevel2 } = await createUser(RoleName.ADMIN);
    const { user: applicant } = await createUser(RoleName.USER);
    const { user: delegate } = await createUser(RoleName.USER);

    const leaveType = await prisma.leaveType.create({
      data: {
        code: `TEST-${randomUUID().slice(0, 8)}`,
        name: "測試假別",
      },
    });

    await prisma.delegation.create({
      data: {
        delegatorId: applicant.id,
        delegateId: delegate.id,
        startAt: new Date(Date.now() - 1000 * 60),
        endAt: new Date(Date.now() + 1000 * 60 * 60),
      },
    });

    const applicantToken = signAuthToken({ userId: applicant.id, role: "USER" });
    const adminLevel1Token = signAuthToken({ userId: adminLevel1.id, role: "ADMIN" });
    const adminLevel2Token = signAuthToken({ userId: adminLevel2.id, role: "ADMIN" });
    const delegateToken = signAuthToken({ userId: delegate.id, role: "USER" });

    const createRes = await request(app)
      .post("/api/leave")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({
        leaveTypeId: leaveType.id,
        startAt: new Date(Date.now() + 1000 * 60 * 60).toISOString(),
        endAt: new Date(Date.now() + 1000 * 60 * 120).toISOString(),
        reason: "integration test",
      });
    expect(createRes.status).toBe(201);
    const leaveId = createRes.body.id as string;

    const delegateApproveRes = await request(app)
      .post(`/api/leave/${leaveId}/approve`)
      .set("Authorization", `Bearer ${delegateToken}`)
      .send();
    expect(delegateApproveRes.status).toBe(403);

    const userAdminEndpointRes = await request(app)
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${applicantToken}`);
    expect(userAdminEndpointRes.status).toBe(403);

    const firstApproveRes = await request(app)
      .post(`/api/leave/${leaveId}/approve`)
      .set("Authorization", `Bearer ${adminLevel1Token}`)
      .send();
    expect(firstApproveRes.status).toBe(200);
    expect(firstApproveRes.body.level).toBe(2);

    const secondApproveRes = await request(app)
      .post(`/api/leave/${leaveId}/approve`)
      .set("Authorization", `Bearer ${adminLevel1Token}`)
      .send();
    expect(secondApproveRes.status).toBe(200);
    expect(secondApproveRes.body.status).toBe("APPROVED");

    await prisma.leaveRequest.deleteMany({ where: { userId: applicant.id } });
    await prisma.delegation.deleteMany({ where: { delegatorId: applicant.id } });
    await prisma.leaveType.delete({ where: { id: leaveType.id } });
    await prisma.user.delete({ where: { id: delegate.id } });
    await prisma.user.delete({ where: { id: applicant.id } });
    await prisma.user.delete({ where: { id: adminLevel2.id } });
    await prisma.user.delete({ where: { id: adminLevel1.id } });
  });

  it("allows same admin to complete both leave approval levels when only one active admin exists", async () => {
    const { user: admin } = await createUser(RoleName.ADMIN);
    const { user: applicant } = await createUser(RoleName.USER);

    const leaveType = await prisma.leaveType.create({
      data: {
        code: `TEST-${randomUUID().slice(0, 8)}`,
        name: "單一管理員測試假別",
      },
    });

    const applicantToken = signAuthToken({ userId: applicant.id, role: "USER" });
    const adminToken = signAuthToken({ userId: admin.id, role: "ADMIN" });

    const createRes = await request(app)
      .post("/api/leave")
      .set("Authorization", `Bearer ${applicantToken}`)
      .send({
        leaveTypeId: leaveType.id,
        startAt: new Date(Date.now() + 1000 * 60 * 60).toISOString(),
        endAt: new Date(Date.now() + 1000 * 60 * 120).toISOString(),
        reason: "single admin approval test",
      });
    expect(createRes.status).toBe(201);

    const leaveId = createRes.body.id as string;

    const level1Res = await request(app)
      .post(`/api/leave/${leaveId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send();
    expect(level1Res.status).toBe(200);
    expect(level1Res.body.level).toBe(2);

    const level2Res = await request(app)
      .post(`/api/leave/${leaveId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send();
    expect(level2Res.status).toBe(200);
    expect(level2Res.body.status).toBe("APPROVED");

    await prisma.leaveRequest.deleteMany({ where: { userId: applicant.id } });
    await prisma.leaveType.delete({ where: { id: leaveType.id } });
    await prisma.user.delete({ where: { id: applicant.id } });
    await prisma.user.delete({ where: { id: admin.id } });
  });
});

describe("missed attendance workflow", () => {
  it("auto-approves eligible missed clock-out requests and updates attendance", async () => {
    const { user } = await createUser(RoleName.USER);
    const token = signAuthToken({ userId: user.id, role: "USER" });
    const dateKey = new Date().toISOString().slice(0, 10);

    const attendance = await prisma.attendanceRecord.create({
      data: {
        userId: user.id,
        dateKey,
        clockInAt: new Date(Date.now() - 1000 * 60 * 60),
      },
    });

    const submitRes = await request(app)
      .post("/api/attendance/missed-requests")
      .set("Authorization", `Bearer ${token}`)
      .send({
        dateKey,
        missingType: "CLOCK_OUT",
        reason: "忘記下班打卡",
        requestedClockOutAt: new Date().toISOString(),
      });

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.status).toBe("APPROVED");

    const refreshedAttendance = await prisma.attendanceRecord.findUnique({ where: { id: attendance.id } });
    expect(refreshedAttendance?.clockOutAt).not.toBeNull();

    await prisma.attendanceAuditEvent.deleteMany({ where: { requestId: submitRes.body.id } });
    await prisma.missedAttendanceRequest.deleteMany({ where: { userId: user.id } });
    await prisma.attendanceRecord.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("routes request to pending approval and allows admin decision", async () => {
    const { user } = await createUser(RoleName.USER);
    const { user: admin } = await createUser(RoleName.ADMIN);
    const userToken = signAuthToken({ userId: user.id, role: "USER" });
    const adminToken = signAuthToken({ userId: admin.id, role: "ADMIN" });
    const dateKey = new Date().toISOString().slice(0, 10);

    await prisma.missedAttendancePolicy.upsert({
      where: { id: `user:${user.id}` },
      update: {
        autoApproveMaxIn30Days: 0,
      },
      create: {
        id: `user:${user.id}`,
        submissionWindowDays: 3,
        monthlyQuota: 2,
        requireEvidence: false,
        autoApproveMaxIn30Days: 0,
      },
    });

    await prisma.attendanceRecord.create({
      data: {
        userId: user.id,
        dateKey,
        clockInAt: new Date(Date.now() - 1000 * 60 * 60),
      },
    });

    const submitRes = await request(app)
      .post("/api/attendance/missed-requests")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        dateKey,
        missingType: "CLOCK_OUT",
        reason: "需要主管核准",
        requestedClockOutAt: new Date().toISOString(),
      });

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.status).toBe("PENDING_APPROVAL");

    const forbiddenPendingRes = await request(app)
      .get("/api/attendance/missed-requests/pending")
      .set("Authorization", `Bearer ${userToken}`);
    expect(forbiddenPendingRes.status).toBe(403);

    const pendingRes = await request(app)
      .get("/api/attendance/missed-requests/pending")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(pendingRes.status).toBe(200);
    expect(Array.isArray(pendingRes.body)).toBe(true);

    const decisionRes = await request(app)
      .post(`/api/attendance/missed-requests/${submitRes.body.id}/decision`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ approve: true, decisionNote: "同意補登" });
    expect(decisionRes.status).toBe(200);
    expect(decisionRes.body.status).toBe("APPROVED");

    await prisma.attendanceAuditEvent.deleteMany({ where: { requestId: submitRes.body.id } });
    await prisma.missedAttendanceRequest.deleteMany({ where: { userId: user.id } });
    await prisma.missedAttendancePolicy.deleteMany({ where: { id: `user:${user.id}` } });
    await prisma.attendanceRecord.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: admin.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });
});

describe("regression guards", () => {
  it("keeps attendance history endpoint auth-protected and response-compatible", async () => {
    const { user } = await createUser(RoleName.USER);
    const token = signAuthToken({ userId: user.id, role: "USER" });
    const dateKey = new Date().toISOString().slice(0, 10);

    await prisma.attendanceRecord.create({
      data: {
        userId: user.id,
        dateKey,
        clockInAt: new Date(Date.now() - 1000 * 60 * 60),
        clockOutAt: new Date(),
      },
    });

    const unauthorizedRes = await request(app).get("/api/attendance/history");
    expect(unauthorizedRes.status).toBe(401);

    const authorizedRes = await request(app)
      .get("/api/attendance/history")
      .set("Authorization", `Bearer ${token}`);
    expect(authorizedRes.status).toBe(200);
    expect(Array.isArray(authorizedRes.body)).toBe(true);
    expect(authorizedRes.body.length).toBeGreaterThan(0);
    expect(authorizedRes.body[0]).toHaveProperty("id");
    expect(authorizedRes.body[0]).toHaveProperty("dateKey");
    expect(authorizedRes.body[0]).toHaveProperty("clockInAt");
    expect(authorizedRes.body[0]).toHaveProperty("clockOutAt");

    await prisma.attendanceRecord.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });
});
