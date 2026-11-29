import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashVerificationCode, MAX_CODE_ATTEMPTS } from "@/lib/email-verification";
import { notifyUserWithEmail } from "@/lib/mailer";

const schema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, "Enter the six-digit code"),
});

export async function POST(req: Request) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message || "Invalid input" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerified) {
      return NextResponse.json({ error: "Invalid or expired code. Request a new code if needed." }, { status: 400 });
    }

    const codeHash = hashVerificationCode(user.id, parsed.data.code);
    const verified = await prisma.$transaction(async (tx) => {
      const reserved = await tx.emailVerification.updateMany({
        where: { userId: user.id, expiresAt: { gt: new Date() }, attempts: { lt: MAX_CODE_ATTEMPTS } },
        data: { attempts: { increment: 1 } },
      });
      if (reserved.count !== 1) return false;
      const consumed = await tx.emailVerification.deleteMany({
        where: {
          userId: user.id,
          codeHash,
          expiresAt: { gt: new Date() },
          attempts: { lte: MAX_CODE_ATTEMPTS },
        },
      });
      if (consumed.count !== 1) return false;
      await tx.user.update({ where: { id: user.id }, data: { emailVerified: true } });
      return true;
    });

    if (!verified) {
      return NextResponse.json({ error: "Invalid or expired code. Request a new code if needed." }, { status: 400 });
    }

    try {
      const account = await prisma.bankAccount.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
      if (account) {
        await notifyUserWithEmail({
          userId: user.id,
          email: user.email,
          name: user.name,
          title: "Welcome to NexusBank",
          message: `Your ${account.accountType} account (${account.accountNumber}) has been opened.`,
          type: "SECURITY",
          details: { "Account Number": account.accountNumber, "Account Type": account.accountType, Status: "Active" },
        });
      }
    } catch (error) {
      console.error("Welcome notification error:", error);
    }

    return NextResponse.json({ message: "Email verified. You can now sign in." });
  } catch (error) {
    console.error("Verify email error:", error);
    return NextResponse.json({ error: "Could not verify email" }, { status: 500 });
  }
}
