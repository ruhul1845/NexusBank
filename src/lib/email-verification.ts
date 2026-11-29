import { createHmac, randomInt } from "node:crypto";
import { prisma } from "./prisma";
import { sendEmail } from "./mailer";

export const CODE_LIFETIME_MS = 10 * 60 * 1000;
export const RESEND_COOLDOWN_MS = 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

export function emailIsConfigured() {
  return Boolean(
    process.env.NEXTAUTH_SECRET &&
      process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.EMAIL_FROM
  );
}

export function hashVerificationCode(userId: string, code: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is required for email verification");
  return createHmac("sha256", secret).update(`${userId}:${code}`).digest("hex");
}

export function newVerificationCode(userId: string) {
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  return { code, codeHash: hashVerificationCode(userId, code) };
}

export async function deliverVerificationCode(email: string, code: string) {
  return sendEmail({
    to: email,
    subject: "[NexusBank] Verify your email",
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a"><h2>Verify your NexusBank email</h2><p>Enter this code to finish opening your account:</p><p style="font-size:32px;font-weight:bold;letter-spacing:8px">${code}</p><p>This code expires in 10 minutes. If you did not register, you can ignore this email.</p></div>`,
    text: `Your NexusBank email verification code is ${code}. It expires in 10 minutes. If you did not register, ignore this email.`,
  });
}

export async function releaseFailedDelivery(userId: string, codeHash: string) {
  await prisma.emailVerification.updateMany({
    where: { userId, codeHash },
    data: { sentAt: new Date(0) },
  });
}
