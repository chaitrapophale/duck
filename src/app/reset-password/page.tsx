"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, Loader2 } from "lucide-react";

function ResetForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Reset token is missing from the link.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not reset password.");
        return;
      }
      setDone(true);
      setTimeout(() => router.push("/login"), 1200);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-3xl border border-[#EED49B] bg-white p-7 shadow-sm sm:p-9">
      <div className="mb-6 flex flex-col items-center text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03] shadow-sm">
          <Compass className="h-6 w-6 stroke-[2.3]" />
        </span>
        <h1 className="mt-4 font-display text-2xl font-extrabold text-[#5B1A03]">
          Set a new password
        </h1>
      </div>

      {done ? (
        <div className="rounded-2xl border border-[#EED49B] bg-[#FFF9E6] p-4 text-center text-sm font-semibold text-[#5B1A03]">
          Password updated! Redirecting to log in…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-2xl border border-[#EE7022] bg-[#FFC15C]/45 px-4 py-3 text-xs font-semibold text-[#5B1A03]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
              New password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#EE7022] py-3 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#D96117] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-[#84452E]">
        <Link href="/login" className="font-bold text-[#5B1A03] underline decoration-[#EE7022] underline-offset-2">
          Back to log in
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF4D2] px-4 py-10 text-[#5B1A03]">
      <Suspense fallback={<div className="text-sm text-[#84452E]">Loading…</div>}>
        <ResetForm />
      </Suspense>
    </div>
  );
}
