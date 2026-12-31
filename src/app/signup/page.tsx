"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, Loader2 } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, confirmPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not create account. Please try again.");
        return;
      }
      router.push("/onboarding");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF4D2] px-4 py-10 text-[#5B1A03]">
      <div className="w-full max-w-md rounded-3xl border border-[#EED49B] bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03] shadow-sm">
            <Compass className="h-6 w-6 stroke-[2.3]" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#5B1A03]">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-[#84452E]">
            Your private research space with verified sources
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-2xl border border-[#EE7022] bg-[#FFC15C]/45 px-4 py-3 text-xs font-semibold text-[#5B1A03]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="name" className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
              Full name
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] placeholder:text-[#84452E]/55 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] placeholder:text-[#84452E]/55 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] placeholder:text-[#84452E]/55 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-1.5 block text-xs font-bold text-[#5B1A03]">
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] placeholder:text-[#84452E]/55 focus:border-[#EE7022] focus:outline-none focus:ring-2 focus:ring-[#EE7022]/30"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#EE7022] py-3 text-sm font-extrabold text-[#5B1A03] shadow-sm transition-colors hover:bg-[#D96117] disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign up
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#84452E]">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-[#5B1A03] underline decoration-[#EE7022] underline-offset-2">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
