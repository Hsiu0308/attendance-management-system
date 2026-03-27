import bcrypt from "bcryptjs";
import { PrismaClient, RoleName } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  await prisma.user.upsert({
    where: { email: "admin@company.local" },
    update: {
      passwordHash,
      mustChangePassword: true,
    },
    create: {
      email: "admin@company.local",
      name: "System Admin",
      passwordHash,
      mustChangePassword: true,
      role: RoleName.ADMIN,
    },
  });

  for (const leaveType of [
    { code: "ANNUAL", name: "年假" },
    { code: "COMP", name: "補休" },
  ]) {
    await prisma.leaveType.upsert({
      where: { code: leaveType.code },
      update: {},
      create: leaveType,
    });
  }

  await prisma.workSchedule.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      workStart: "09:00",
      workEnd: "18:00",
    },
  });

  await prisma.missedAttendancePolicy.upsert({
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
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
