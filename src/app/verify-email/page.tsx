"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function VerifyEmailForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState(
    params.get("delivery") === "failed"
      ? "Your account was created, but the email could not be sent. Please request a new code."
      : "Enter the six-digit code we sent to your email. It expires in 10 minutes."
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await response.json();
      if (!response.ok) setError(data.error || "Verification failed");
      else {
        setVerified(true);
        setMessage(data.message);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) setError(data.error || "Could not send code");
      else setMessage(data.message);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <Link href="/" className="text-lg font-bold text-slate-900">NexusBank</Link>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Verify your email</h1>
          <p className="mt-2 text-sm text-slate-500">{message}</p>
        </div>
        {error && <p role="alert" className="mt-5 text-center text-sm font-medium text-rose-600">{error}</p>}
        {verified ? (
          <Link href="/login" className="mt-6 flex w-full justify-center rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700">
            Continue to sign in
          </Link>
        ) : (
          <>
            <form onSubmit={verify} className="mt-6 space-y-4">
              <div>
                <label htmlFor="verification-email" className="mb-1 block text-sm font-medium text-slate-700">Email address</label>
                <input id="verification-email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-500" />
              </div>
              <div>
                <label htmlFor="verification-code" className="mb-1 block text-sm font-medium text-slate-700">Verification code</label>
                <input id="verification-code" type="text" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} placeholder="000000" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-center text-lg tracking-[0.35em] outline-none focus:border-brand-500" />
              </div>
              <button disabled={busy} type="submit" className="w-full rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                {busy ? "Please wait..." : "Verify email"}
              </button>
            </form>
            <button disabled={busy || !email.trim()} onClick={resend} className="mt-4 w-full text-center text-sm font-semibold text-brand-600 hover:underline disabled:opacity-50">
              Send a new code
            </button>
          </>
        )}
        <p className="mt-5 text-center text-sm text-slate-500"><Link href="/login" className="font-semibold text-brand-600 hover:underline">Back to sign in</Link></p>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<div className="min-h-screen bg-white" />}><VerifyEmailForm /></Suspense>;
}
