"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CATEGORIES } from "@/lib/categories";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  interests: string[];
  preferences: {
    defaultMode?: "quick" | "deep";
    answerStyle?: "concise" | "balanced" | "detailed";
  };
}

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [defaultMode, setDefaultMode] = useState<"quick" | "deep">("quick");
  const [answerStyle, setAnswerStyle] = useState<"simple" | "expert">("simple");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.user) {
          router.push("/login");
          return;
        }
        setUser(d.user);
        setName(d.user.name);
        setInterests(d.user.interests ?? []);
        setDefaultMode(d.user.preferences?.defaultMode === "deep" ? "deep" : "quick");
        setAnswerStyle(d.user.preferences?.answerStyle === "expert" ? "expert" : "simple");
      })
      .finally(() => setLoading(false));
  }, [router]);

  const toggleInterest = (cat: string) => {
    setInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, interests, defaultMode, answerStyle }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg(d.error || "Could not update profile.");
        return;
      }
      setUser(d.user);
      setStatusMsg("Profile saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(d.error || "Could not delete account.");
        return;
      }
      router.push("/signup");
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">Profile</h1>
          <p className="text-sm text-[#84452E]">Manage your name, interests, and preferences</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#84452E]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EE7022]" />
            Loading profile…
          </div>
        ) : (
          <>
            <form
              onSubmit={handleSave}
              className="space-y-5 rounded-3xl border border-[#EED49B] bg-white p-6 shadow-xs"
            >
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#5B1A03]">Full name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full max-w-md rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-4 py-2.5 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#5B1A03]">Email</label>
                <div className="text-sm text-[#84452E]">{user?.email}</div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-[#5B1A03]">
                  Interests ({interests.length})
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const selected = interests.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleInterest(cat)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${
                          selected
                            ? "border-[#EE7022] bg-[#EE7022] text-[#5B1A03]"
                            : "border-[#EED49B] bg-[#FFF9E6] text-[#5B1A03] hover:bg-[#FFC15C]/50"
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#5B1A03]">Default mode</label>
                  <select
                    value={defaultMode}
                    onChange={(e) => setDefaultMode(e.target.value as "quick" | "deep")}
                    className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3 py-2 text-sm text-[#5B1A03]"
                  >
                    <option value="quick">Quick Answer</option>
                    <option value="deep">Deep Research</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#5B1A03]">Answer style</label>
                  <select
                    value={answerStyle}
                    onChange={(e) => setAnswerStyle(e.target.value as "simple" | "expert")}
                    className="w-full rounded-2xl border border-[#EED49B] bg-[#FFF9E6] px-3 py-2 text-sm text-[#5B1A03]"
                  >
                    <option value="simple">Simple</option>
                    <option value="expert">Expert</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-full bg-[#EE7022] px-6 py-2.5 text-sm font-extrabold text-[#5B1A03] hover:bg-[#D96117] disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save changes
                </button>
                {statusMsg && <span className="text-xs font-semibold text-[#84452E]">{statusMsg}</span>}
              </div>
            </form>

            {/* Delete Account */}
            <form
              onSubmit={handleDeleteAccount}
              className="space-y-3 rounded-3xl border border-[#EE7022]/60 bg-[#FFC15C]/25 p-6"
            >
              <h2 className="font-display text-base font-bold text-[#5B1A03]">
                Delete account
              </h2>
              <p className="text-xs text-[#84452E]">
                Permanently removes your account and all saved research, history, and notifications.
              </p>
              {deleteError && (
                <div className="rounded-xl border border-[#EE7022] bg-white px-3 py-2 text-xs font-semibold text-[#5B1A03]">
                  {deleteError}
                </div>
              )}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your password to confirm"
                  className="flex-1 rounded-2xl border border-[#EED49B] bg-white px-4 py-2 text-sm text-[#5B1A03] focus:border-[#EE7022] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#5B1A03] px-5 py-2 text-xs font-extrabold text-[#FFF4D2] hover:opacity-90 disabled:opacity-60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? "Deleting…" : "Delete account"}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </AppShell>
  );
}
