import { prisma } from "./prisma.js";

export async function sendEmail(recipient: string, subject: string, content: string) {
  await prisma.notificationLog.create({
    data: {
      recipient,
      subject,
      status: "sent",
      error: null,
    },
  });

  console.log("EMAIL", { recipient, subject, content });
}
