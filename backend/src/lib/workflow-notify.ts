import { RoleName } from "@prisma/client";
import { prisma } from "./prisma.js";
import { sendEmail } from "./email.js";

export async function notifyUserAndActiveDelegates(userId: string, subject: string, content: string) {
  const now = new Date();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      delegations: {
        where: {
          startAt: { lte: now },
          endAt: { gte: now },
        },
        include: { delegate: true },
      },
    },
  });

  if (!user) {
    return;
  }

  const recipients = new Set<string>([user.email]);
  for (const delegation of user.delegations) {
    recipients.add(delegation.delegate.email);
  }

  for (const recipient of recipients) {
    await sendEmail(recipient, subject, content);
  }
}

export async function notifyAllAdmins(subject: string, content: string) {
  const admins = await prisma.user.findMany({
    where: { role: RoleName.ADMIN, isActive: true },
    select: { email: true },
  });

  for (const admin of admins) {
    await sendEmail(admin.email, subject, content);
  }
}
