"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Compass, Loader2 } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";

export default function OnboardingPage() {
  const router = useRouter();
  const [interests, setInterests] = useState<string[]>([]);
  const [defaultMode, setDefaultMode] = useState<"quick" | "deep">("quick");
  const [answerStyle, setAnswerStyle] = useState<"concise" | "balanced" | "detailed">("concise");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleInterest = (cat: string) => {
    setInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interests, defaultMode, answerStyle }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Could not save preferences.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF4D2] px-4 py-10 text-[#5B1A03]">
      <div className="w-full max-w-2xl rounded-3xl border border-[#EED49B] bg-white p-7 shadow-sm sm:p-9 space-y-6">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EE7022] text-[#5B1A03]">
            <Compass className="h-6 w-6 stroke-[2.3]" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-[#5B1A03]">
            Personalize your workspace
          </h1>
          <p className="mt-1 text-sm text-[#84452E]">
            Pick the topics you care about most (optional — you can ask anything).
          </p>
        </div>

        {error && (
          <div className="rounded-2xl border border-[#EE7022] bg-[#FFC15C]/45 px-4 py-3 text-xs font-semibold text-[#5B1A03]">
            {error}
          </div>
        )}

        <div>
          <h2 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#84452E]">
            Interests ({interests.length} selected)
          </h2>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const selected = interests.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleInterest(cat)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    selected
                      ? "border-[#EE7022] bg-[#EE7022] text-[#5B1A03]"
                      : "border-[#EED49B] bg-[#FFF9E6] text-[#5B1A03] hover:bg-[#FFC15C]/60"
                  }`}
                >
                  {selected && <Check className="h-3 w-3 stroke-[3]" />}
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#84452E]">
              Default Mode
            </h2>
            <div className="flex gap-2">
              {(["quick", "deep"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDefaultMode(m)}
                  className={`flex-1 rounded-2xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                    defaultMode === m
                      ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                      : "border-[#EED49B] bg-[#FFF9E6] text-[#5B1A03]"
                  }`}
                >
                  {m === "quick" ? "Quick Answer" : "Deep Research"}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-[#84452E]">
              Answer Style
            </h2>
            <div className="flex gap-2">
              {(["concise", "balanced", "detailed"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setAnswerStyle(s)}
                  className={`flex-1 rounded-2xl border px-2 py-2.5 text-xs font-bold capitalize transition-colors ${
                    answerStyle === s
                      ? "border-[#EE7022] bg-[#FFC15C] text-[#5B1A03]"
                      : "border-[#EED49B] bg-[#FFF9E6] text-[#5B1A03]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="text-xs font-bold text-[#84452E] hover:text-[#5B1A03]"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#EE7022] px-6 py-2.5 text-sm font-extrabold text-[#5B1A03] shadow-sm hover:bg-[#D96117] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Continue to workspace
          </button>
        </div>
      </div>
    </div>
  );
}
