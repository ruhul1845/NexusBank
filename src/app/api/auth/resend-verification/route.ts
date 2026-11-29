import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  CODE_LIFETIME_MS,
  RESEND_COOLDOWN_MS,
  deliverVerificationCode,
  emailIsConfigured,
  newVerificationCode,
  releaseFailedDelivery,
} from "@/lib/email-verification";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    if (!emailIsConfigured()) {
      return NextResponse.json({ error: "Email verification is not configured. Please contact support." }, { status: 503 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerified) {
      return NextResponse.json({ message: "If this email needs verification, a code has been sent." });
    }

    const { code, codeHash } = newVerificationCode(user.id);
    const now = new Date();
    const updated = await prisma.emailVerification.updateMany({
      where: { userId: user.id, sentAt: { lte: new Date(now.getTime() - RESEND_COOLDOWN_MS) } },
      data: { codeHash, expiresAt: new Date(now.getTime() + CODE_LIFETIME_MS), sentAt: now, attempts: 0 },
    });
    if (updated.count !== 1) {
      return NextResponse.json({ error: "Please wait 60 seconds before requesting another code." }, { status: 429 });
    }

    const delivered = await deliverVerificationCode(email, code);
    if (!delivered) {
      await releaseFailedDelivery(user.id, codeHash);
      return NextResponse.json({ error: "Could not send email. Please try again." }, { status: 503 });
    }

    return NextResponse.json({ message: "A new code has been sent. It expires in 10 minutes." });
  } catch (error) {
    console.error("Resend verification error:", error);
    return NextResponse.json({ error: "Could not send verification code" }, { status: 500 });
  }
}
